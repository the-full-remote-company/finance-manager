import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { install, plist, uninstall } from "../backup/install.mjs";
import { restore, rowsInCopy } from "../backup/restore.mjs";

/**
 * The daily copy, its installation and the restore (feature 012, T034 to T036: FR-009 to FR-011).
 * `docker`, `age` and the tools of macOS are small scripts here, so this runs everywhere. The real
 * ones are used by backup-roundtrip.test.ts.
 */
const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ONLINE =
  "postgresql://neondb_owner:made-up-key@ep-made-up-123.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const LOCAL = "postgres://owner:owner@localhost:5432/finance_sample";
const PUBLIC_KEY = `age1${"q".repeat(58)}`;
const PRIVATE_KEY = "AGE-SECRET-KEY-1MADEUP";
const DAY = 24 * 60;

let home: string;
let bin: string;
let folder: string;
let copies: string;
const path = process.env.PATH ?? "";

/** A command that notes how it was called, and then does `body`. */
function tool(name: string, body: string) {
  const file = join(bin, name);
  writeFileSync(file, `#!/bin/bash\nprintf '%s\\n' "${name} $*" >> "${home}/calls"\n${body}\n`);
  chmodSync(file, 0o755);
}
const calls = () =>
  existsSync(join(home, "calls")) ? readFileSync(join(home, "calls"), "utf8") : "";

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "backup-"));
  bin = join(home, "bin");
  folder = join(home, "Library/Application Support/finance-manager");
  copies = join(folder, "copies");
  mkdirSync(bin);
  mkdirSync(copies, { recursive: true });
  process.env.PATH = `${bin}:${path}`;

  tool(
    "docker",
    '[ "$1" = info ] && exit 0\ncat > "$HOME/stdin-of-docker"\nprintf "PGDMP content"',
  );
  // "Encrypts" by turning the text around, so that a test sees whether it ran.
  tool("age", 'while [ "$1" != -o ]; do shift; done\nrev > "$2"');
  tool("security", `[ "$1" = find-generic-password ] && printf '%s\\n' "${ONLINE}"\nexit 0`);
  tool("osascript", "");
});
afterEach(() => {
  process.env.PATH = path;
  rmSync(home, { recursive: true, force: true });
});

describe("copy", () => {
  function run(...args: string[]) {
    copyFileSync(join(repo, "scripts/backup/backup.sh"), join(folder, "backup.sh"));
    if (!existsSync(join(folder, "recipient.txt"))) installedBefore(0);
    const result = spawnSync("/bin/bash", [join(folder, "backup.sh"), ...args], {
      encoding: "utf8",
      env: {
        HOME: home,
        PATH: process.env.PATH,
        BACKUP_DOCKER_TRIES: "1",
        BACKUP_LIMIT_SECONDS: "3",
      },
    });
    return { status: result.status, text: result.stdout + result.stderr };
  }
  const age = (file: string, minutes: number) => {
    const time = Date.now() / 1000 - minutes * 60;
    utimesSync(file, time, time);
  };
  const existing = (name: string, minutes: number) => {
    const file = join(copies, `finance-manager-${name}.dump.age`);
    writeFileSync(file, "old");
    age(file, minutes);
    return file;
  };
  const installedBefore = (minutes: number) => {
    writeFileSync(join(folder, "recipient.txt"), PUBLIC_KEY);
    age(join(folder, "recipient.txt"), minutes);
  };

  it("saves only the encrypted content, readable only for the owner", () => {
    expect(run().status).toBe(0);
    const [name, ...others] = readdirSync(copies);
    expect(others).toEqual([]);
    expect(name).toMatch(/^finance-manager-\d{4}-\d\d-\d\dT\d{6}Z\.dump\.age$/);
    expect(readFileSync(join(copies, name!), "utf8").trim()).toBe("tnetnoc PMDGP");
    expect(statSync(join(copies, name!)).mode & 0o077).toBe(0);
    expect(calls()).toContain(`age -e -R ${join(folder, "recipient.txt")}`);
  });

  it("uses the same PostgreSQL as the project, and never shows the address", () => {
    const { text } = run("--now");
    const compose = readFileSync(join(repo, "docker-compose.yml"), "utf8");
    const image = /image: (postgres:\S+)/.exec(compose)?.[1];
    expect(calls()).toContain(` ${String(image)} `);
    expect(calls() + text).not.toContain("made-up");
    expect(readFileSync(join(home, "stdin-of-docker"), "utf8")).toBe(`${ONLINE}\n`);
    expect(calls()).toContain("PGSSLROOTCERT=system");
    expect(calls()).not.toContain("container:finance-db");
  });

  it("reaches a local database through its container", () => {
    tool("security", `printf '%s\\n' "${LOCAL}"`);
    expect(run().status).toBe(0);
    expect(calls()).toContain("--network container:finance-db");
    expect(calls()).not.toContain("PGSSLROOTCERT");
  });

  it("makes one copy a day, and one more only by hand", () => {
    existing("a", 60);
    expect(run().status).toBe(0);
    expect(calls()).toBe("");
    expect(run("--now").status).toBe(0);
    expect(readdirSync(copies)).toHaveLength(2);
  });

  it("makes the missed copy when the last one is a day old", () => {
    existing("a", DAY);
    run();
    expect(readdirSync(copies)).toHaveLength(2);
  });

  it("deletes copies after 30 days, and nothing else", () => {
    const old = existing("old", 30 * DAY + 5);
    const young = existing("young", 30 * DAY - 60);
    const other = join(copies, "something-else.txt");
    writeFileSync(other, "");
    age(other, 90 * DAY);
    run();
    expect([old, young, other].map((file) => existsSync(file))).toEqual([false, true, true]);
  });

  const failures: [string, () => void][] = [
    [
      "Docker is not running",
      () => {
        tool("docker", "exit 1");
      },
    ],
    [
      "the database breaks off in the middle",
      () => {
        tool("docker", '[ "$1" = info ] && exit 0\nprintf PGDMPhalf\nexit 1');
      },
    ],
    [
      "the content is empty",
      () => {
        tool("docker", "cat > /dev/null; exit 0");
      },
    ],
    [
      "the encryption fails",
      () => {
        tool("age", "cat > /dev/null; exit 1");
      },
    ],
    [
      "the address is missing",
      () => {
        tool("security", "exit 44");
      },
    ],
    [
      "nothing answers",
      () => {
        tool("docker", '[ "$1" = info ] && exit 0\nexec sleep 20');
      },
    ],
  ];
  it.each(failures)("keeps every old copy and no half one when %s", (_, breakIt) => {
    const old = existing("old", 40 * DAY);
    breakIt();
    expect(run().status).toBe(1);
    expect(readdirSync(copies)).toEqual([old.slice(copies.length + 1)]);
  });

  it("shows a notice after 7 days without a copy, once a day", () => {
    installedBefore(30 * DAY);
    existing("old", 7 * DAY + 5);
    tool("docker", "exit 1");
    run();
    run();
    expect(calls().match(/^osascript/gm)).toHaveLength(1);
    age(join(folder, "last-notice"), DAY + 5);
    run();
    expect(calls().match(/^osascript/gm)).toHaveLength(2);
  });

  it("shows no notice before, and none when the missed copy works", () => {
    installedBefore(30 * DAY);
    const old = existing("old", 6 * DAY);
    tool("docker", "exit 1");
    run();
    expect(calls()).not.toContain("osascript");
    age(old, 8 * DAY);
    tool("docker", '[ "$1" = info ] && exit 0\nprintf PGDMPcontent');
    run();
    expect(calls()).not.toContain("osascript");
  });

  it("counts from the installation when there has never been a copy", () => {
    tool("docker", "exit 1");
    installedBefore(DAY);
    run();
    expect(calls()).not.toContain("osascript");
    age(join(folder, "recipient.txt"), 8 * DAY);
    run();
    expect(calls()).toContain("osascript");
  });
});

/** Answers the questions of a command, and keeps everything it says. */
function terminal(...answers: string[]) {
  const said: string[] = [];
  const hidden: string[] = [];
  const answer = (question: string) => {
    said.push(question);
    const next = answers.shift();
    if (next === undefined) throw new Error(`no answer for: ${question}`);
    return Promise.resolve(next);
  };
  return {
    said,
    hidden,
    ask: answer,
    askHidden: (question: string) => {
      hidden.push(question);
      return answer(question);
    },
    say: (line: string) => said.push(line),
  };
}

describe("installation", () => {
  const agent = () =>
    join(home, "Library/LaunchAgents/com.thefullremotecompany.finance-manager.backup.plist");
  const options = () => ({ home, platform: "darwin", uid: 501 });

  beforeEach(() => {
    rmSync(folder, { recursive: true });
    // The keychain: `security -i` reads its command from the input.
    tool(
      "security",
      `if [ "$1" = -i ]; then sed -E 's/.* -w "(.*)"$/\\1/' > "${home}/keychain"; fi
       if [ "$1" = find-generic-password ]; then cat "${home}/keychain"; fi`,
    );
    tool(
      "age",
      'while [ $# -gt 0 ] && [ "$1" != -o ]; do shift; done\n[ $# -gt 0 ] && rev > "$2"; cat > /dev/null; exit 0',
    );
    tool("launchctl", "");
    tool("tmutil", "");
  });

  it("sets everything up and makes the first copy", async () => {
    const screen = terminal(ONLINE, PUBLIC_KEY);
    expect(await install(screen, options())).toBe(0);
    expect(readdirSync(copies)).toHaveLength(1);
    expect(readFileSync(join(home, "keychain"), "utf8")).toContain("sslmode=verify-full");
    expect(existsSync(agent())).toBe(true);
    expect(calls()).toContain("launchctl bootstrap gui/501");
    expect(calls()).toContain(`tmutil addexclusion ${folder}`);
    expect(screen.hidden[0]).toContain("Address");
  });

  it("leaves the address only in the keychain", async () => {
    const screen = terminal(ONLINE, PUBLIC_KEY);
    await install(screen, options());
    expect(calls() + screen.said.join("\n")).not.toContain("made-up");
    for (const file of readdirSync(folder, { recursive: true }) as string[]) {
      const full = join(folder, file);
      if (statSync(full).isFile()) expect(readFileSync(full, "utf8")).not.toContain("made-up");
    }
    expect(readFileSync(agent(), "utf8")).not.toContain("made-up");
  });

  it("starts the check every hour and after the login", () => {
    const text = plist("/Users/a&b/backup.sh");
    expect(text).toMatch(/<key>StartCalendarInterval<\/key>\s*<dict>\s*<key>Minute<\/key>/);
    expect(text).toMatch(/<key>RunAtLoad<\/key>\s*<true\/>/);
    expect(text).toContain("/Users/a&amp;b/backup.sh");
  });

  it.each([
    ["another system", [], { platform: "linux" }],
    ["the pooled address", [ONLINE.replace("-123.", "-123-pooler."), PUBLIC_KEY], {}],
    ["the address of the app", [ONLINE.replace("neondb_owner", "app"), PUBLIC_KEY], {}],
    ["no address", ["made-up-key", PUBLIC_KEY], {}],
    ["an address that could end the command", [`${LOCAL}?a="b`, PUBLIC_KEY], {}],
    ["the private key", [ONLINE, PRIVATE_KEY], {}],
  ])("refuses %s and installs nothing", async (_, answers, change) => {
    const screen = terminal(...answers);
    expect(await install(screen, { ...options(), ...change })).toBe(1);
    expect(existsSync(agent())).toBe(false);
    expect(existsSync(join(home, "keychain"))).toBe(false);
    expect(screen.said.join("\n")).not.toContain("made-up");
  });

  it("does not start the daily copy when the first one fails", async () => {
    tool("docker", "exit 1");
    expect(await install(terminal(ONLINE, PUBLIC_KEY), options())).toBe(1);
    expect(existsSync(agent())).toBe(false);
  });

  it("removes everything except the copies", async () => {
    await install(terminal(ONLINE, PUBLIC_KEY), options());
    const screen = terminal();
    expect(await uninstall(screen, options())).toBe(0);
    expect(existsSync(agent())).toBe(false);
    expect(readdirSync(folder)).toEqual(["copies"]);
    expect(readdirSync(copies)).toHaveLength(1);
    expect(calls()).toContain("security delete-generic-password");
    expect(calls()).toContain("launchctl bootout gui/501/");
    expect(screen.said.join("\n")).toContain("30 days");
  });
});

describe("restore", () => {
  const DATA = [
    "COPY public.users (id, email) FROM stdin;",
    "1\ta@example.test",
    "2\tCOPY public.fake (id) FROM stdin;",
    "\\.",
    "",
    "COPY public.accounts (id) FROM stdin;",
    "\\.",
    "",
  ].join("\n");

  beforeEach(() => {
    for (const day of ["01", "02"]) {
      writeFileSync(join(copies, `finance-manager-2027-01-${day}T060000Z.dump.age`), day);
    }
    tool("age", `cat > "${home}/key"\nfor last; do :; done\ncat "$last"`);
    database({});
  });

  /** A container whose database has these tables and rows. */
  function database({ exists = false, tables = 0, rows = "public.accounts|0\npublic.users|2" }) {
    writeFileSync(join(home, "data"), DATA);
    tool(
      "docker",
      `cat > /dev/null
       case "$*" in
         *"from pg_database"*) echo ${exists ? "1" : ""} ;;
         *"count(*) from pg_class"*) echo ${String(tables)} ;;
         *query_to_xml*) printf '%s\\n' "${rows}" ;;
         *--data-only*) cat "${home}/data" ;;
       esac`,
    );
  }
  const options = () => ({ copies });

  it("restores the newest copy into a new database and compares every table", async () => {
    const screen = terminal("", "", PRIVATE_KEY);
    expect(await restore(screen, options())).toBe(0);
    expect(calls()).toContain("finance-manager-2027-01-02T060000Z.dump.age");
    expect(calls()).toContain("createdb -U owner finance_restored");
    expect(calls()).toContain("--single-transaction");
    expect(screen.said.join("\n")).toMatch(/public\.users\s+2\s+2/);
  });

  it("never shows the private key", async () => {
    const screen = terminal("", "", PRIVATE_KEY);
    await restore(screen, options());
    expect(screen.hidden).toHaveLength(1);
    expect(calls() + screen.said.join("\n")).not.toContain(PRIVATE_KEY);
    expect(readFileSync(join(home, "key"), "utf8").trim()).toBe(PRIVATE_KEY);
  });

  it("restores an older copy when asked", async () => {
    await restore(terminal("2", "", PRIVATE_KEY), options());
    expect(calls()).toContain("finance-manager-2027-01-01T060000Z.dump.age");
  });

  it.each(["finance", "Finance", " finance ", "postgres", "template1", "a b", "x;drop", "--help"])(
    'refuses the database "%s" before anything else',
    async (name) => {
      expect(await restore(terminal("", name), options())).toBe(1);
      expect(calls()).not.toMatch(/createdb|pg_restore|age/);
    },
  );

  it("refuses a database that is not empty", async () => {
    database({ exists: true, tables: 3 });
    expect(await restore(terminal("", "finance_used", PRIVATE_KEY), options())).toBe(1);
    expect(calls()).not.toMatch(/createdb|dropdb|pg_restore/);
  });

  it.each([
    ["a row is missing", "public.accounts|0\npublic.users|1"],
    ["a table is missing", "public.users|2"],
    ["there is one table too many", "public.accounts|0\npublic.more|0\npublic.users|2"],
  ])("fails and says so when %s", async (_, rows) => {
    database({ rows });
    const screen = terminal("", "", PRIVATE_KEY);
    expect(await restore(screen, options())).toBe(1);
    expect(screen.said.join("\n")).toContain("DIFFERENT");
  });

  it("fails with the wrong key and changes nothing", async () => {
    tool("age", "cat > /dev/null; exit 1");
    expect(await restore(terminal("", "", PRIVATE_KEY), options())).toBe(1);
    expect(calls()).not.toContain("createdb");
  });

  it("removes its own new database when the restore fails, never an existing one", async () => {
    const broken = (exists: boolean) =>
      tool(
        "docker",
        `cat > /dev/null
         case "$*" in
           *"from pg_database"*) echo ${exists ? "1" : ""} ;;
           *"count(*) from pg_class"*) echo 0 ;;
           *--data-only*) cat "${home}/data" ;;
           *--single-transaction*) exit 1 ;;
         esac`,
      );
    broken(false);
    expect(await restore(terminal("", "", PRIVATE_KEY), options())).toBe(1);
    expect(calls()).toContain("dropdb -U owner finance_restored");
    rmSync(join(home, "calls"));
    broken(true);
    expect(await restore(terminal("", "", PRIVATE_KEY), options())).toBe(1);
    expect(calls()).not.toContain("dropdb");
  });

  it("counts rows, also when one looks like the start of a table", () => {
    expect(rowsInCopy(Buffer.from(DATA))).toEqual(
      new Map([
        ["public.users", 2],
        ["public.accounts", 0],
      ]),
    );
  });

  it("says so when there is no copy", async () => {
    rmSync(copies, { recursive: true });
    expect(await restore(terminal(), options())).toBe(1);
  });
});
