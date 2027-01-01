import { createAccount, hashPassword, setPassword } from "@finance/auth";
import { createDatabase, createPool, sql, type Database } from "@finance/db";
import { displayNameSchema, emailSchema, newPasswordSchema } from "../src/schemas/account.js";

/**
 * `pnpm account:create` and `pnpm account:set-password` (feature 012, FR-013).
 * They need the address of the database and nothing else, so they also work
 * while registration is closed, and never over the internet without that key.
 */

export interface Terminal {
  ask(question: string): Promise<string>;
  /** Like `ask`, but what is typed does not appear. */
  askHidden(question: string): Promise<string>;
  say(line: string): void;
}

/** A reason to stop that is safe to show: it never contains anything that was typed. */
class Refusal extends Error {}

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

function parseAddress(input: string): { url: URL; local: boolean } {
  const url = URL.canParse(input) ? new URL(input) : null;
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Refusal("This is not the address of a database. It begins with postgres://");
  }
  // `?host=` would win over the host in front of it.
  return { url, local: LOCAL_HOSTS.includes(url.hostname) && !url.searchParams.has("host") };
}

/**
 * The address to connect with. Everything that is not on this computer is
 * reached over an encrypted connection with a checked certificate, whatever
 * the address says. Without `sslmode`, `pg` would not encrypt at all.
 */
export function connectionAddress(input: string): string {
  const { url, local } = parseAddress(input);
  if (local) return input;
  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}

/** The codes of PostgreSQL and Node for which there is something useful to say. */
const REASONS: Readonly<Record<string, string>> = {
  "28P01": "The database refused the user or the password in the address.",
  "3D000": "There is no database with the name in the address.",
  ECONNREFUSED: "The database did not answer.",
  ENOTFOUND: "The server in the address was not found.",
  ETIMEDOUT: "The database did not answer in time.",
};

/** Only a code. The error itself can carry the address, the key and the input (Article VIII). */
function describeError(error: unknown): string {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth += 1) {
    const { code } = current as { code?: unknown };
    if (typeof code === "string")
      return REASONS[code] ?? `The database reported an error (${code}).`;
    current = current.cause;
  }
  return "The command failed for an unknown reason.";
}

/** Article I: a privileged role would get around the separation of the workspaces. */
async function checkDatabase(db: Database): Promise<void> {
  const result = await db.execute<{ ready: boolean; privileged: boolean }>(
    sql`select to_regclass('public.users') is not null as "ready",
          r.rolsuper or r.rolbypassrls or exists (
            select from pg_tables t where t.schemaname = 'public' and t.tableowner = current_user
          ) as "privileged"
        from pg_roles r where r.rolname = current_user`,
  );
  const row = result.rows[0];
  if (row?.privileged !== false) {
    throw new Refusal("Use the address with the role `app`, not with the owner of the database.");
  }
  if (!row.ready) {
    throw new Refusal("This database has no tables yet. Apply the database changes first.");
  }
}

async function askEmail(terminal: Terminal): Promise<string> {
  const email = emailSchema.safeParse(await terminal.ask("E-mail address: "));
  if (!email.success) throw new Refusal("This is not a valid e-mail address.");
  return email.data;
}

async function askNewPassword(terminal: Terminal): Promise<string> {
  const password = newPasswordSchema.safeParse(
    await terminal.askHidden("Password, at least 12 characters (hidden): "),
  );
  if (!password.success) throw new Refusal("The password needs at least 12 characters.");
  if ((await terminal.askHidden("The same password again (hidden): ")) !== password.data) {
    throw new Refusal("The two passwords are not the same.");
  }
  return hashPassword(password.data);
}

/** Asks for the database, runs `work` with it, and answers with the exit code. */
async function withDatabase(
  terminal: Terminal,
  work: (db: Database) => Promise<void>,
): Promise<number> {
  try {
    const input = (await terminal.askHidden("Address of the database (hidden): ")).trim();
    const connectionString = connectionAddress(input);
    const place = parseAddress(input).local ? "on this computer" : "online";
    const pool = createPool({ connectionString, max: 1 });
    try {
      const db = createDatabase(pool);
      await checkDatabase(db);
      terminal.say(`Connected to a database ${place}.`);
      await work(db);
    } finally {
      await pool.end();
    }
    return 0;
  } catch (error) {
    terminal.say(error instanceof Refusal ? error.message : describeError(error));
    terminal.say("Nothing was changed.");
    return 1;
  }
}

export function createAccountCommand(terminal: Terminal): Promise<number> {
  return withDatabase(terminal, async (db) => {
    const displayName = displayNameSchema.safeParse((await terminal.ask("Name: ")).trim());
    if (!displayName.success) throw new Refusal("The name needs 1 to 120 characters.");
    const email = await askEmail(terminal);
    const passwordHash = await askNewPassword(terminal);

    const { created } = await createAccount(db, {
      email,
      displayName: displayName.data,
      passwordHash,
      confirmToken: null,
    });
    if (!created) throw new Refusal("This e-mail address already has an account.");
    terminal.say("The account is ready. You can sign in now.");
  });
}

export function setPasswordCommand(terminal: Terminal): Promise<number> {
  return withDatabase(terminal, async (db) => {
    const email = await askEmail(terminal);
    const passwordHash = await askNewPassword(terminal);

    const account = await setPassword(db, { email, passwordHash });
    if (!account) throw new Refusal("There is no account with this e-mail address.");
    terminal.say("The new password is set, and all devices are signed out.");
    if (!account.confirmed) {
      terminal.say("The e-mail address is not confirmed yet, so signing in is still refused.");
    }
  });
}
