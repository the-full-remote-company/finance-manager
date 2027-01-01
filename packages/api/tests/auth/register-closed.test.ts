import { hashPassword } from "@finance/auth";
import { sql } from "@finance/db";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../../src/router.js";
import {
  PASSWORD,
  appDb,
  caller,
  closePools,
  registerUnconfirmed,
  resetAuthTables,
  scalar,
} from "../support/confirmation.js";

vi.mock("@finance/auth", async (importOriginal) => {
  const original = await importOriginal<typeof import("@finance/auth")>();
  return {
    ...original,
    hashPassword: vi.fn(original.hashPassword),
    sendConfirmationEmail: vi.fn(() => Promise.resolve()),
  };
});

/**
 * Feature 012, FR-006 and FR-007: registration is closed unless
 * REGISTRATION_OPEN is exactly `true`. The server refuses it before it looks at
 * the address, so the answer cannot say whether an account exists.
 *
 * The other tests run with open registration (vitest.config.ts).
 */
const KNOWN = "known@example.test";

/** Every value that is not exactly `true`, with the reason it could be there. */
const CLOSED: readonly [string, string | undefined][] = [
  ["missing", undefined],
  ["empty", ""],
  ["switched off", "false"],
  ["misspelled", "ture"],
  ["in capitals", "TRUE"],
  ["with a space", "true "],
  ["another word for yes", "1"],
];

/** What the browser gets: the complete answer, not only the error. */
async function register(input: unknown): Promise<{ status: number; body: string }> {
  const response = await fetchRequestHandler({
    endpoint: "/api/trpc",
    req: new Request("http://localhost/api/trpc/auth.register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
    router: appRouter,
    createContext: () => ({ db: appDb, sessionToken: null, ip: "203.0.113.7" }),
  });
  return { status: response.status, body: await response.text() };
}

const registration = (email: string) => ({ email, password: PASSWORD, displayName: "Person" });

const rows = () =>
  scalar(sql`select concat_ws(' ',
    (select count(*) from "workspaces"),
    (select count(*) from "users"),
    (select count(*) from "confirmation_tokens"),
    (select count(*) from "sessions"),
    (select count(*) from "audit_events"),
    (select count(*) from "auth_attempts"))`);

beforeEach(async () => {
  await resetAuthTables();
  await registerUnconfirmed(KNOWN);
  vi.mocked(hashPassword).mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(closePools);

describe("auth.register with a closed registration", () => {
  for (const [reason, value] of CLOSED) {
    it(`refuses and writes nothing when the flag is ${reason}`, async () => {
      vi.stubEnv("REGISTRATION_OPEN", value);
      const before = await rows();

      await expect(
        caller().caller.auth.register(registration("new@example.test")),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        cause: { appCode: "REGISTRATION_CLOSED" },
      });

      expect(await rows()).toBe(before);
    });
  }

  it("gives a known, an unknown and an invalid address the same answer", async () => {
    vi.stubEnv("REGISTRATION_OPEN", undefined);
    const before = await rows();

    const unknown = await register(registration("new@example.test"));
    const known = await register(registration(KNOWN));
    const invalid = await register({ email: "not-an-address" });

    expect(unknown.status).toBe(403);
    expect(JSON.parse(unknown.body)).toMatchObject({
      error: { message: "registration_closed", data: { appCode: "REGISTRATION_CLOSED" } },
    });
    expect(known).toEqual(unknown);
    expect(invalid).toEqual(unknown);
    expect(await rows()).toBe(before);
  });

  it("refuses before the slow work, so the time cannot tell them apart either", async () => {
    vi.stubEnv("REGISTRATION_OPEN", undefined);

    await register(registration("new@example.test"));
    await register(registration(KNOWN));

    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("keeps the answer the same after many attempts", async () => {
    vi.stubEnv("REGISTRATION_OPEN", undefined);

    const answers = [];
    for (let attempt = 0; attempt < 12; attempt += 1) {
      answers.push(await register(registration(KNOWN)));
    }

    expect(new Set(answers.map(({ status }) => status))).toEqual(new Set([403]));
    expect(new Set(answers.map(({ body }) => body)).size).toBe(1);
  });

  it("creates the account when the flag is exactly `true`", async () => {
    vi.stubEnv("REGISTRATION_OPEN", "true");

    const { status } = await register(registration("new@example.test"));

    expect(status).toBe(200);
    expect(
      await scalar(sql`select count(*)::text from "users" where "email" = 'new@example.test'`),
    ).toBe("1");
  });
});
