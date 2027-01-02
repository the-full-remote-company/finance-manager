import { createDatabase, createPool, sql } from "@finance/db";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Context } from "../../src/context.js";
import { AUTH_RATE_LIMIT } from "../../src/middleware/rate-limit.js";
import { appRouter } from "../../src/router.js";
import { registerConfirmedWorkspace } from "../support/session.js";

/**
 * Feature 013, FR-006, FR-007, FR-009: every use of the attempt limit deletes
 * the counts that no longer serve a purpose, and never gets in the way.
 */
const appPool = createPool({
  connectionString: process.env.DATABASE_URL ?? "postgres://app:app@localhost:5432/finance",
});
const ownerPool = createPool({
  connectionString:
    process.env.DATABASE_URL_OWNER ?? "postgres://owner:owner@localhost:5432/finance",
});
const appDb = createDatabase(appPool);
const ownerDb = createDatabase(ownerPool);

const EMAIL = "person@example.test";
const IP = "203.0.113.7";
const PASSWORD = "correct horse battery";

beforeEach(async () => {
  await ownerDb.execute(sql`truncate table "workspaces" cascade`);
  await ownerDb.execute(sql`delete from "auth_attempts"`);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await ownerDb.execute(sql`grant delete on "auth_attempts" to app`);
});

afterAll(async () => {
  await appPool.end();
  await ownerPool.end();
});

function caller() {
  const ctx: Context = { db: appDb, sessionToken: null, ip: IP, setSessionCookie: vi.fn() };
  return appRouter.createCaller(ctx);
}

/** Counts of other people, recognisable by their number of attempts. */
async function addCount(attempts: number, age: string): Promise<void> {
  await ownerDb.execute(
    sql`insert into "auth_attempts" ("identifier_hash", "ip_hash", "window_start", "attempts")
        values (decode(md5(random()::text), 'hex'), decode(md5(random()::text), 'hex'),
                now() - ${age}::interval, ${attempts})`,
  );
}

async function othersCounts(): Promise<number[]> {
  const found = await ownerDb.execute<{ attempts: number }>(
    sql`select "attempts" from "auth_attempts" where "attempts" > 100 order by "attempts"`,
  );
  return found.rows.map((row) => row.attempts);
}

describe("old counts of attempts (feature 013)", () => {
  const uses: [string, () => Promise<unknown>][] = [
    ["a failed sign-in", () => caller().auth.signIn({ email: EMAIL, password: "wrong password" })],
    ["a successful sign-in", () => caller().auth.signIn({ email: EMAIL, password: PASSWORD })],
    [
      "a registration",
      () =>
        caller().auth.register({ email: "new@example.test", password: PASSWORD, displayName: "N" }),
    ],
    ["a new confirmation link", () => caller().auth.resendConfirmation({ email: EMAIL })],
  ];

  it.each(uses)("are deleted by %s, and current ones stay", async (_, use) => {
    await registerConfirmedWorkspace(appDb, ownerDb, EMAIL);
    await addCount(101, "61 minutes");
    await addCount(102, "40 days");
    await addCount(103, "10 minutes");

    await use().catch(() => undefined);

    expect(await othersCounts()).toEqual([103]);
  });

  it("are also deleted by an attempt that the limit refuses, and the lock stays", async () => {
    for (let attempt = 0; attempt < AUTH_RATE_LIMIT.maxAttempts; attempt += 1) {
      await caller()
        .auth.signIn({ email: EMAIL, password: "wrong password" })
        .catch(() => undefined);
    }
    await addCount(101, "2 hours");

    for (let attempt = 0; attempt < 2; attempt += 1) {
      await expect(
        caller().auth.signIn({ email: EMAIL, password: "wrong password" }),
      ).rejects.toMatchObject({ cause: { appCode: "RATE_LIMITED" } });
    }
    expect(await othersCounts()).toEqual([]);
  });

  it("do not prevent signing in if they cannot be deleted, and the log names nobody", async () => {
    await registerConfirmedWorkspace(appDb, ownerDb, EMAIL);
    await addCount(101, "2 hours");
    await ownerDb.execute(sql`revoke delete on "auth_attempts" from app`);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await caller().auth.signIn({ email: EMAIL, password: PASSWORD });

    expect(typeof result.workspaceId).toBe("string");
    expect(log.mock.calls).toEqual([["old counts of attempts could not be deleted"]]);
  });

  it("are deleted while two people sign in at the same time", async () => {
    await registerConfirmedWorkspace(appDb, ownerDb, EMAIL);
    await registerConfirmedWorkspace(appDb, ownerDb, "second@example.test");
    for (let count = 101; count < 121; count += 1) await addCount(count, "2 hours");

    await Promise.all(
      [EMAIL, "second@example.test"].map((email) =>
        caller().auth.signIn({ email, password: PASSWORD }),
      ),
    );

    expect(await othersCounts()).toEqual([]);
  });
});
