import { createDatabase, createPool, sql, type Database } from "@finance/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Context } from "../src/context.js";
import { AUTH_RATE_LIMIT } from "../src/middleware/rate-limit.js";
import { appRouter } from "../src/router.js";
import { registerConfirmedWorkspace } from "./support/session.js";

/**
 * T143: dataRights.deleteAccount — re-authentication required; workspace
 * deleted in one transaction; every previously valid identifier returns
 * NOT_FOUND or AUTH_FAILED afterwards (FR-041, SC-009, Story 9 scenario 3).
 */

const PASSWORD = "correct horse battery";

const appPool = createPool({
  connectionString: process.env.DATABASE_URL ?? "postgres://app:app@localhost:5432/finance",
});
const ownerPool = createPool({
  connectionString:
    process.env.DATABASE_URL_OWNER ?? "postgres://owner:owner@localhost:5432/finance",
});
const appDb = createDatabase(appPool);
const ownerDb = createDatabase(ownerPool);

afterAll(async () => {
  await appPool.end();
  await ownerPool.end();
});

beforeEach(async () => {
  await ownerDb.execute(sql`truncate table "workspaces" cascade`);
});

let registrations = 0;
async function registerWorkspace(db: Database = appDb) {
  registrations += 1;
  return registerConfirmedWorkspace(db, ownerDb, `delete-${String(registrations)}@example.test`);
}

function callerWithToken(token: string, db: Database = appDb) {
  const ctx: Context = { db, sessionToken: token, ip: "10.0.0.1" };
  return appRouter.createCaller(ctx);
}

describe("dataRights.deleteAccount", () => {
  it("AUTH_FAILED when the wrong password is supplied", async () => {
    const { token } = await registerWorkspace();
    const c = callerWithToken(token);

    await expect(
      c.dataRights.deleteAccount({ password: "wrong password", confirmation: "DELETE" }),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      cause: { appCode: "AUTH_FAILED" },
    });
  });

  it("RATE_LIMITED after too many wrong passwords, even with the correct one, and nothing is deleted", async () => {
    const { token, workspaceId } = await registerWorkspace();
    const c = callerWithToken(token);

    // Attempts are counted inside the transaction of the refused call, so this
    // also fails if a refusal ever starts to undo the counting.
    for (let attempt = 0; attempt < AUTH_RATE_LIMIT.maxAttempts; attempt += 1) {
      await expect(
        c.dataRights.deleteAccount({ password: "wrong password", confirmation: "DELETE" }),
      ).rejects.toMatchObject({ cause: { appCode: "AUTH_FAILED" } });
    }

    await expect(
      c.dataRights.deleteAccount({ password: PASSWORD, confirmation: "DELETE" }),
    ).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
      cause: { appCode: "RATE_LIMITED" },
    });

    const remaining = await ownerDb.execute<{ id: string }>(
      sql`select "id" from "workspaces" where "id" = ${workspaceId}`,
    );
    expect(remaining.rows).toHaveLength(1);
  });

  it("deletes successfully with the correct password and confirmation", async () => {
    const { token } = await registerWorkspace();
    const c = callerWithToken(token);

    const result = await c.dataRights.deleteAccount({
      password: PASSWORD,
      confirmation: "DELETE",
    });
    expect(result.ok).toBe(true);
  });

  it("every subsequent call with the same session returns AUTH_FAILED (session deleted)", async () => {
    const { token } = await registerWorkspace();
    const c = callerWithToken(token);

    await c.dataRights.deleteAccount({ password: PASSWORD, confirmation: "DELETE" });

    // Session was cascade-deleted with the workspace, so protectedProcedure
    // cannot resolve it.
    await expect(c.dashboard.horizon()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("workspace data is gone: the owner DB shows no workspace row (SC-009)", async () => {
    const { token, workspaceId } = await registerWorkspace();
    const c = callerWithToken(token);

    // Create data before deletion
    await c.accounts.create({ name: "Girokonto" });
    await c.categories.create({ name: "Wohnen", direction: "expense" });

    // Delete account
    await c.dataRights.deleteAccount({ password: PASSWORD, confirmation: "DELETE" });

    // Owner DB confirms nothing remains
    const { schema } = await import("@finance/db");
    const { eq } = await import("@finance/db");
    const remaining = await ownerDb
      .select({ id: schema.workspaces.id })
      .from(schema.workspaces)
      .where(eq(schema.workspaces.id, workspaceId));
    expect(remaining).toHaveLength(0);
  });

  it("requires the literal string DELETE as confirmation", async () => {
    const { token } = await registerWorkspace();
    const c = callerWithToken(token);

    await expect(
      // @ts-expect-error — testing that a wrong confirmation is rejected
      c.dataRights.deleteAccount({ password: PASSWORD, confirmation: "delete" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
