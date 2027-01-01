import { sql } from "@finance/db";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  connectionAddress,
  createAccountCommand,
  setPasswordCommand,
} from "../../scripts/account-commands.js";
import {
  PASSWORD,
  appDb,
  caller,
  closePools,
  registerUnconfirmed,
  resetAuthTables,
  scalar,
} from "../support/confirmation.js";

vi.mock("@finance/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@finance/auth")>()),
  sendConfirmationEmail: vi.fn(() => Promise.resolve()),
}));

/**
 * Feature 012, FR-012 and FR-013: the owner creates a confirmed account, or
 * sets a new password, with a command and the address of the database. Neither
 * depends on the registration flag, which is off in every test here.
 */
const APP_URL = process.env.DATABASE_URL ?? "postgres://app:app@localhost:5432/finance";
const OWNER_URL = process.env.DATABASE_URL_OWNER ?? "postgres://owner:owner@localhost:5432/finance";
const EMAIL = "person@example.test";
const NEW_PASSWORD = "a completely new phrase";

type Command = typeof createAccountCommand;

/** Answers the questions in order and keeps everything that the command shows. */
async function run(command: Command, answers: readonly string[]) {
  const rest = [...answers];
  const hidden: string[] = [];
  const output: string[] = [];
  const answer = (question: string) => {
    output.push(question);
    const next = rest.shift();
    if (next === undefined) throw new Error(`no answer left for: ${question}`);
    return Promise.resolve(next);
  };
  const exitCode = await command({
    ask: answer,
    askHidden: (question) => {
      hidden.push(question);
      return answer(question);
    },
    say: (line) => output.push(line),
  });
  return { exitCode, hidden, output: output.join("\n") };
}

const create = (email = EMAIL, password = PASSWORD, url = APP_URL) =>
  run(createAccountCommand, [url, "Person", email, password, password]);
const setPassword = (email = EMAIL, password = NEW_PASSWORD, url = APP_URL) =>
  run(setPasswordCommand, [url, email, password, password]);

/** Every account with everything that could change, and the number of workspaces. */
const state = () =>
  scalar(sql`select concat_ws(' ',
    (select count(*) from "workspaces"),
    (select count(*) from "sessions"),
    (select string_agg(u::text, ';' order by u."id") from "users" u))`);

beforeEach(async () => {
  await resetAuthTables();
  vi.stubEnv("REGISTRATION_OPEN", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

afterAll(closePools);

describe("account:create", () => {
  it("creates a confirmed account that can sign in at once", async () => {
    const { exitCode } = await create();

    expect(exitCode).toBe(0);
    const { caller: c, setSessionCookie } = caller();
    await c.auth.signIn({ email: EMAIL, password: PASSWORD });
    expect(setSessionCookie).toHaveBeenCalledTimes(1);
    expect(await scalar(sql`select "confirmed_at" is not null from "users"`)).toBe(true);
    expect(await scalar(sql`select count(*)::int from "confirmation_tokens"`)).toBe(0);
    expect(
      await scalar(sql`select string_agg("type"::text, ',') from "audit_events"
      where "type" <> 'sign_in_succeeded'`),
    ).toBe("account_confirmed");
  });

  it("creates exactly one workspace, and it is empty", async () => {
    await create();

    expect(
      await scalar(sql`select concat_ws(' ',
        (select count(*) from "workspaces"),
        (select count(*) from "users"),
        (select count(*) from "accounts"),
        (select count(*) from "categories"),
        (select count(*) from "commitments"),
        (select count(*) from "commitment_amounts"),
        (select count(*) from "amount_overrides"))`),
    ).toBe("1 1 0 0 0 0 0");
  });

  it("says that an address has an account already, in any notation, and changes nothing", async () => {
    await create();
    const before = await state();

    const { exitCode, output } = await create(" Person@Example.Test ", NEW_PASSWORD);

    expect(exitCode).toBe(1);
    expect(output).toMatch(/already has an account/);
    expect(await state()).toBe(before);
  });

  it.each([
    ["a password with 11 characters", [APP_URL, "Person", EMAIL, "elevenchars"], /12 characters/],
    ["two different passwords", [APP_URL, "Person", EMAIL, PASSWORD, NEW_PASSWORD], /not the same/],
    ["an invalid address", [APP_URL, "Person", "not-an-address"], /e-mail address/],
    ["an empty name", [APP_URL, "  "], /name/],
  ])("refuses %s and writes nothing", async (_reason, answers, message) => {
    const before = await state();
    const { exitCode, output } = await run(createAccountCommand, answers);

    expect(exitCode).toBe(1);
    expect(output).toMatch(message);
    expect(await state()).toBe(before);
  });
});

describe("account:set-password", () => {
  it("replaces the password", async () => {
    await create();

    expect((await setPassword()).exitCode).toBe(0);

    const { caller: c } = caller();
    await expect(c.auth.signIn({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({
      cause: { appCode: "AUTH_FAILED" },
    });
    await c.auth.signIn({ email: EMAIL, password: NEW_PASSWORD });
  });

  it("ends all sessions of this account and none of another", async () => {
    await create();
    await create("other@example.test");
    const tokens: string[] = [];
    for (const email of [EMAIL, EMAIL, "other@example.test"]) {
      const { caller: c, setSessionCookie } = caller();
      await c.auth.signIn({ email, password: PASSWORD });
      tokens.push(setSessionCookie.mock.calls[0]?.[0] as string);
    }

    await setPassword();

    const { appRouter } = await import("../../src/router.js");
    const sessions = await Promise.all(
      tokens.map((sessionToken) =>
        appRouter.createCaller({ db: appDb, sessionToken, ip: null }).auth.session({}),
      ),
    );
    expect(sessions.map((session) => session !== null)).toEqual([false, false, true]);
    await caller().caller.auth.signIn({ email: "other@example.test", password: PASSWORD });
  });

  it("says that an address has no account, and changes nothing", async () => {
    await create();
    const before = await state();

    const { exitCode, output } = await setPassword("nobody@example.test");

    expect(exitCode).toBe(1);
    expect(output).toMatch(/no account/);
    expect(await state()).toBe(before);
  });

  it("refuses a short password and changes nothing", async () => {
    await create();
    const before = await state();

    const { exitCode, output } = await run(setPasswordCommand, [APP_URL, EMAIL, "elevenchars"]);

    expect(exitCode).toBe(1);
    expect(output).toMatch(/12 characters/);
    expect(await state()).toBe(before);
  });

  it("does not confirm an unconfirmed account, and says so", async () => {
    vi.stubEnv("REGISTRATION_OPEN", "true");
    await registerUnconfirmed(EMAIL);

    const { exitCode, output } = await setPassword();

    expect(exitCode).toBe(0);
    expect(output).toMatch(/not confirmed/);
    expect(await scalar(sql`select "confirmed" from "users"`)).toBe(false);
  });
});

describe.each([
  ["account:create", createAccountCommand, [APP_URL, "Person", EMAIL, PASSWORD, PASSWORD]],
  ["account:set-password", setPasswordCommand, [APP_URL, EMAIL, PASSWORD, PASSWORD]],
] as const)("%s keeps keys out of sight", (_name, command, answers) => {
  const withUrl = (url: string) => run(command, [url, ...answers.slice(1)]);

  it("asks for the database address and the password hidden, and never shows them", async () => {
    await create();
    const { hidden, output } = await run(command, answers);

    expect(hidden).toHaveLength(3);
    expect(hidden[0]).toMatch(/database/i);
    expect(hidden[1]).toMatch(/password/i);
    expect(hidden[2]).toMatch(/password/i);
    expect(output).not.toContain(APP_URL);
    expect(output).not.toContain(PASSWORD);
  });

  it("refuses the owner role, for which the row level security does not apply", async () => {
    const before = await state();
    const { exitCode, output } = await withUrl(OWNER_URL);

    expect(exitCode).toBe(1);
    expect(output).toMatch(/role `app`/);
    expect(await state()).toBe(before);
  });

  it.each([
    ["is no address", "s3cret-key"],
    ["has a wrong port", "postgres://app:s3cret-key@127.0.0.1:1/hidden-name"],
    ["has a broken port", "postgres://app:s3cret-key@127.0.0.1:port/hidden-name"],
    ["has a wrong password", APP_URL.replace(/\/\/app:[^@]*@/, "//app:s3cret-key@")],
    ["has an unknown database", APP_URL.replace(/\/[^/]*$/, "/s3cret-key")],
  ])("shows no part of the address when it %s", async (_reason, url) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { exitCode, output } = await withUrl(url);

    expect(exitCode).toBe(1);
    expect(output + JSON.stringify(logged.mock.calls)).not.toMatch(
      /s3cret-key|hidden-name|127\.0\.0\.1|localhost/,
    );
    expect(output).toMatch(/Nothing was changed/);
  });
});

describe("the address of the database", () => {
  it.each([
    "postgres://app:app@db.example.test/main",
    "postgres://app:app@db.example.test/main?sslmode=require&channel_binding=require",
    "postgres://app:app@db.example.test/main?sslmode=disable",
    "postgres://app:app@localhost/main?host=db.example.test",
  ])("is only used encrypted and with a checked certificate online: %s", (address) => {
    expect(new URL(connectionAddress(address)).searchParams.getAll("sslmode")).toEqual([
      "verify-full",
    ]);
  });

  it.each(["localhost", "127.0.0.1", "[::1]"])("stays as it is on this computer: %s", (host) => {
    const address = `postgres://app:app@${host}:5432/main`;
    expect(connectionAddress(address)).toBe(address);
  });
});
