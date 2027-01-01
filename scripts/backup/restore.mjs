import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { answer, Refusal } from "./terminal.mjs";

/**
 * `pnpm backup:restore` (feature 012, FR-010). Restores a copy into an empty
 * database in the local container, and compares the number of rows of every
 * table with the copy. The opened copy is only in memory, never on the disk.
 */

const SUFFIX = ".dump.age";
const SIZE_LIMIT = 2 ** 31 - 1;

/** Databases that are never a target, whatever is in them. */
const PROTECTED = new Set(["finance", "postgres", "template0", "template1"]);

/** The rows of every table, counted in the text of `pg_restore --data-only`. */
export function rowsInCopy(text) {
  const rows = new Map();
  let table = null;
  for (let start = 0; start < text.length;) {
    const found = text.indexOf(10, start);
    const end = found === -1 ? text.length : found;
    if (table === null) {
      // Only between two tables, because a row can look like this too.
      const match = /^COPY (.+?) \(.*\) FROM stdin;$/.exec(text.toString("utf8", start, end));
      if (match) {
        table = match[1];
        rows.set(table, 0);
      }
    } else if (end - start === 2 && text[start] === 92 && text[start + 1] === 46) {
      table = null; // the line "\."
    } else {
      rows.set(table, rows.get(table) + 1);
    }
    start = end + 1;
  }
  return rows;
}

const TABLES = `
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and n.nspname <> 'information_schema' and n.nspname !~ '^pg_'`;
const COUNT_TABLES = `select count(*) ${TABLES.trim()}`;
const COUNT_ROWS = `
  select format('%I.%I', n.nspname, c.relname), (xpath('/row/rows/text()', query_to_xml(
    format('select count(*) as rows from %I.%I', n.nspname, c.relname), false, true, '')))[1]
  ${TABLES}`;

/**
 * What the copy contains, without two kinds of rights that Neon sets for its
 * own roles. They do not exist anywhere else, and the app does not need them:
 * the rights of `app` belong to the tables.
 */
const withoutRightsOfNeon = (list) =>
  list
    .split("\n")
    .filter((line) => !/^\d+; \d+ \d+ (DEFAULT ACL|ACL - SCHEMA) /.test(line))
    .join("\n");

export function restore(
  terminal,
  { copies, container = process.env.BACKUP_DATABASE_CONTAINER ?? "finance-db" },
) {
  const inContainer = (args, input = "") => {
    const result = spawnSync("docker", ["exec", "-i", container, ...args], {
      input,
      maxBuffer: SIZE_LIMIT,
    });
    return {
      ok: result.status === 0 && !result.error,
      out: result.stdout ?? Buffer.alloc(0),
      // The messages of PostgreSQL: they name tables, never a key.
      error: String(result.stderr ?? "").trim(),
    };
  };
  const ask = (database, query) => {
    const args = ["psql", "-U", "owner", "-d", database, "-X", "-At", "-v", "ON_ERROR_STOP=1"];
    const { ok, out } = inContainer([...args, "-c", query]);
    if (!ok) {
      throw new Refusal("The local database does not answer. Start it with: docker compose up -d");
    }
    return out.toString("utf8").trim();
  };

  return answer(terminal, async () => {
    // The names contain the time, so their order is the order of the copies.
    const files = existsSync(copies)
      ? readdirSync(copies)
          .filter((name) => name.endsWith(SUFFIX) && !name.startsWith("."))
          .sort()
          .reverse()
      : [];
    if (files.length === 0) throw new Refusal(`There is no copy in ${copies}`);

    terminal.say("Copies, newest first. The times are UTC:");
    files.forEach((name, index) => {
      terminal.say(`  ${String(index + 1)}  ${name.slice(0, -SUFFIX.length)}`);
    });
    const number = (await terminal.ask("Number of the copy [1]: ")).trim() || "1";
    const file = /^\d+$/.test(number) ? files[Number(number) - 1] : undefined;
    if (!file) throw new Refusal("There is no copy with this number.");

    const database =
      (await terminal.ask("Name of the new local database [finance_restored]: ")).trim() ||
      "finance_restored";
    if (PROTECTED.has(database.toLowerCase())) {
      throw new Refusal(`The database ${database} is protected. Choose another name.`);
    }
    if (!/^[a-z][a-z0-9_]{0,62}$/.test(database)) {
      throw new Refusal("Use only small letters, numbers and _ for the name.");
    }
    const exists =
      ask("postgres", `select 1 from pg_database where datname = '${database}'`) === "1";
    if (exists && ask(database, COUNT_TABLES) !== "0") {
      throw new Refusal("This database is not empty. Choose another name.");
    }

    const key = (
      await terminal.askHidden("Private key from your password manager (hidden): ")
    ).trim();
    const opened = spawnSync("age", ["-d", "-i", "-", join(copies, file)], {
      input: `${key}\n`,
      maxBuffer: SIZE_LIMIT,
    });
    if (opened.error?.code === "ENOENT") {
      throw new Refusal("The program `age` is missing. Install it with: brew install age");
    }
    if (opened.status !== 0 || opened.error) {
      throw new Refusal("The copy cannot be opened with this key. Nothing was changed.");
    }
    const dump = opened.stdout;

    const list = inContainer(["pg_restore", "--list"], dump);
    const data = inContainer(["pg_restore", "--data-only", "--file=-"], dump);
    if (!list.ok || !data.ok) throw new Refusal("The copy is damaged. Nothing was changed.");
    const expected = rowsInCopy(data.out);

    if (!exists && !inContainer(["createdb", "-U", "owner", database]).ok) {
      throw new Refusal("The new database could not be created.");
    }
    // All or nothing. The list is an argument, because the input is the dump.
    const restored = inContainer(
      [
        "sh",
        "-c",
        'list="$(mktemp)"; printf "%s" "$1" > "$list"; ' +
          'pg_restore -U owner -d "$2" --no-owner --single-transaction --exit-on-error -L "$list"; ' +
          'result=$?; rm -f "$list"; exit $result',
        "restore",
        withoutRightsOfNeon(list.out.toString("utf8")),
        database,
      ],
      dump,
    );
    if (!restored.ok) {
      if (!exists) inContainer(["dropdb", "-U", "owner", database]);
      if (restored.error) terminal.say(restored.error);
      throw new Refusal("The copy could not be restored. Nothing was changed.");
    }

    const actual = new Map(
      ask(database, COUNT_ROWS)
        .split("\n")
        .filter(Boolean)
        .map((line) => [line.slice(0, line.lastIndexOf("|")), Number(line.split("|").at(-1))]),
    );
    const tables = [...new Set([...expected.keys(), ...actual.keys()])].sort();
    const width = Math.max(...tables.map((name) => name.length), 5);
    const row = (...cells) =>
      cells[0].padEnd(width) +
      cells
        .slice(1)
        .map((c) => c.padStart(10))
        .join("");
    let different = tables.length === 0;
    terminal.say("");
    terminal.say(row("Table", "Copy", "Restored"));
    for (const name of tables) {
      const [before, after] = [expected.get(name), actual.get(name)];
      different ||= before !== after;
      terminal.say(
        row(name, String(before ?? "-"), String(after ?? "-")) +
          (before === after ? "" : "  DIFFERENT"),
      );
    }
    terminal.say("");
    if (different) throw new Refusal(`The database ${database} does NOT match the copy.`);
    terminal.say(`All ${String(tables.length)} tables match. The database is called ${database}.`);
    terminal.say("To look at it in the app, see docs/operations.md. To delete it:");
    terminal.say(`  docker exec ${container} dropdb -U owner ${database}`);
  });
}
