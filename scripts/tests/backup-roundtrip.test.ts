import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { restore } from "../backup/restore.mjs";

/**
 * A copy and its restore with the real PostgreSQL, Docker and `age` (feature 012, T034, T035). It
 * starts a container of its own and never looks at the one of the project. Only the keychain of
 * macOS is replaced.
 *
 * The source has the roles that Neon has: an owner who is no superuser, and default rights for
 * internal roles that do not exist in the database that the copy is restored into.
 */
const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const compose = readFileSync(join(repo, "docker-compose.yml"), "utf8");
const image = String(/image: (postgres:\S+)/.exec(compose)?.[1]);
const SOURCE = `finance-backup-source-${String(process.pid)}`;
const TARGET = `finance-backup-target-${String(process.pid)}`;
const SECRET_ROW = "made-up-person@example.test";

const home = mkdtempSync(join(tmpdir(), "backup-roundtrip-"));
const copies = join(home, "copies");
const path = process.env.PATH ?? "";
let privateKey = "";

function run(command: string, args: string[], input = "") {
  const result = spawnSync(command, args, { encoding: "utf8", input });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")}\n${result.stderr}`);
  return result.stdout.trim();
}
const sql = (container: string, user: string, database: string, query: string) =>
  run(
    "docker",
    // prettier-ignore
    ["exec", "-i", container, "psql", "-U", user, "-d", database, "-XAtq", "-v", "ON_ERROR_STOP=1"],
    query,
  );

function start(name: string, user: string) {
  // prettier-ignore
  run("docker", ["run", "-d", "--rm", "--name", name, "-e", `POSTGRES_USER=${user}`,
    "-e", "POSTGRES_PASSWORD=made-up", "-e", "POSTGRES_DB=empty", image]);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    // Through the network: while it is being set up, the server answers only inside.
    const ready = ["exec", name, "pg_isready", "-q", "-h", "127.0.0.1"];
    if (spawnSync("docker", ready).status === 0) return;
    spawnSync("sleep", ["1"]);
  }
  throw new Error("PostgreSQL did not start");
}

beforeAll(() => {
  start(SOURCE, "cloud_admin");
  start(TARGET, "owner");
  sql(TARGET, "owner", "empty", "create role app");
  sql(
    SOURCE,
    "cloud_admin",
    "empty",
    `create role neon_superuser bypassrls;
     create role neondb_owner login password 'made-up' bypassrls;
     create role app;
     create database neondb owner neondb_owner;`,
  );
  sql(
    SOURCE,
    "cloud_admin",
    "neondb",
    `alter default privileges for role cloud_admin in schema public
       grant all on tables to neon_superuser with grant option;
     grant all on schema public to neon_superuser;`,
  );
  // All database changes of the app, then made-up rows.
  const migrations = join(repo, "packages/db/migrations");
  for (const file of readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    sql(SOURCE, "neondb_owner", "neondb", readFileSync(join(migrations, file), "utf8"));
  }
  sql(
    SOURCE,
    "neondb_owner",
    "neondb",
    `insert into workspaces (name) select 'Haushalt ' || n from generate_series(1, 3) n;
     insert into workspaces (name) values (E'COPY public.x (id) FROM stdin;\\n\\\\.\\nÄ');
     insert into users (workspace_id, email, display_name, password_hash)
       select id, '${SECRET_ROW}', 'Made up', 'none' from workspaces limit 1;`,
  );

  mkdirSync(copies);
  const key = run("age-keygen", []);
  privateKey = String(/^AGE-SECRET-KEY-.*$/m.exec(key)?.[0]);
  writeFileSync(join(home, "recipient.txt"), String(/public key: (.*)/i.exec(key)?.[1]));
  copyFileSync(join(repo, "scripts/backup/backup.sh"), join(home, "backup.sh"));
  const keychain = join(home, "bin", "security");
  mkdirSync(dirname(keychain));
  writeFileSync(
    keychain,
    "#!/bin/sh\necho postgresql://neondb_owner:made-up@localhost:5432/neondb\n",
  );
  chmodSync(keychain, 0o755);
}, 120_000);

afterAll(() => {
  spawnSync("docker", ["rm", "-f", "-v", SOURCE, TARGET]);
  rmSync(home, { recursive: true, force: true });
});

function copy() {
  return spawnSync("/bin/bash", [join(home, "backup.sh"), "--now"], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${join(home, "bin")}:${path}`,
      BACKUP_DATABASE_CONTAINER: SOURCE,
    },
  });
}
async function restoreWith(...answers: string[]) {
  const said: string[] = [];
  const next = () => Promise.resolve(answers.shift() ?? "");
  const status = await restore(
    { ask: next, askHidden: next, say: (line: string) => said.push(line) },
    { copies, container: TARGET },
  );
  return { status, text: said.join("\n") };
}

describe("copy and restore with the real tools", () => {
  it("saves an encrypted copy", () => {
    const { status, stdout, stderr } = copy();
    expect(stderr).toBe("");
    expect(status).toBe(0);
    expect(stdout).toContain("saved");
    const [name] = readdirSync(copies);
    const content = readFileSync(join(copies, name!), "latin1");
    expect(content.startsWith("age-encryption.org/v1")).toBe(true);
    expect(content).not.toContain("workspaces");
  });

  it("does not open it with another key", async () => {
    const other = /^AGE-SECRET-KEY-.*$/m.exec(run("age-keygen", []))?.[0];
    const { status, text } = await restoreWith("", "", String(other));
    expect(status).toBe(1);
    expect(text).toContain("cannot be opened");
  });

  it("restores the same rows, policies and rights", async () => {
    const { status, text } = await restoreWith("", "", privateKey);
    expect(text).toContain("tables match");
    expect(status).toBe(0);
    for (const query of [
      "select id, name, created_at from workspaces order by id",
      "select id, email from users order by id",
      "select tablename, policyname, roles, qual from pg_policies order by 1, 2",
      "select relname, relrowsecurity, relforcerowsecurity from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace order by 1",
      "select table_name, privilege_type from information_schema.role_table_grants where grantee = 'app' order by 1, 2",
    ]) {
      const before = sql(SOURCE, "neondb_owner", "neondb", query);
      expect(before).not.toBe("");
      expect(sql(TARGET, "owner", "finance_restored", query)).toBe(before);
    }
  });

  it("does not restore over a database with content", async () => {
    const { status, text } = await restoreWith("", "", privateKey);
    expect(status).toBe(1);
    expect(text).toContain("not empty");
  });

  it("saves nothing when the database cannot be read completely", () => {
    sql(SOURCE, "cloud_admin", "neondb", "alter role neondb_owner nobypassrls");
    const before = readdirSync(copies);
    expect(copy().status).toBe(1);
    expect(readdirSync(copies)).toEqual(before);
  });
});
