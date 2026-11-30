import { createDatabase, createPool, sql, type Database } from "@finance/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Context } from "../src/context.js";
import { appRouter } from "../src/router.js";
import { registerConfirmedWorkspace } from "./support/session.js";

/**
 * T142: dataRights.export — every field of every record the workspace holds,
 * no password_hash, no session data, schemaVersion: 1 (FR-040, SC-008).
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
  return registerConfirmedWorkspace(db, ownerDb, `export-${String(registrations)}@example.test`);
}

function callerWithToken(token: string, db: Database = appDb) {
  const ctx: Context = { db, sessionToken: token, ip: "10.0.0.1" };
  return appRouter.createCaller(ctx);
}

async function populatedFixture() {
  const { token, workspaceId } = await registerWorkspace();
  const c = callerWithToken(token);

  const account = await c.accounts.create({ name: "Girokonto" });
  const dest = await c.accounts.create({ name: "Depot" });
  const category = await c.categories.create({ name: "Wohnen", direction: "expense" });
  const today = new Date().toISOString().slice(0, 10);

  const commitment = await c.commitments.create({
    name: "Miete",
    direction: "expense",
    kind: "expense",
    categoryId: category.id,
    sourceAccountId: account.id,
    transferAccountId: dest.id,
    sharePercent: 50,
    rhythm: "monthly",
    startDate: today,
    initialAmount: { minor: "95000", currency: "EUR" },
  });

  const full = await c.commitments.get({ id: commitment.id });
  const initialAmountId = full.amounts[0]!.id;

  await c.overrides.set({
    commitmentId: commitment.id,
    month: today.slice(0, 7),
    amount: { minor: "90000", currency: "EUR" },
  });

  return {
    c,
    workspaceId,
    accountId: account.id,
    categoryId: category.id,
    commitmentId: commitment.id,
    initialAmountId,
  };
}

describe("dataRights.export", () => {
  it("returns schemaVersion: 1 and a valid exportedAt ISO timestamp", async () => {
    const { c } = await populatedFixture();
    const result = await c.dataRights.export();
    expect(result.schemaVersion).toBe(1);
    expect(new Date(result.exportedAt).toISOString()).toBe(result.exportedAt);
  });

  it("includes workspace, accounts, categories and commitments", async () => {
    const { c, workspaceId, accountId, categoryId, commitmentId } = await populatedFixture();
    const result = await c.dataRights.export();

    expect(result.workspace.id).toBe(workspaceId);
    expect(result.accounts.some((a) => a.id === accountId)).toBe(true);
    expect(result.categories.some((c) => c.id === categoryId)).toBe(true);
    expect(result.commitments.some((c) => c.id === commitmentId)).toBe(true);
  });

  it("includes commitmentAmounts and amountOverrides", async () => {
    const { c, initialAmountId, commitmentId } = await populatedFixture();
    const result = await c.dataRights.export();

    expect(result.commitmentAmounts.some((a) => a.id === initialAmountId)).toBe(true);
    expect(result.amountOverrides.some((o) => o.commitmentId === commitmentId)).toBe(true);
  });

  it("SC-008 / FR-040: users contain no password_hash and no session data", async () => {
    const { c } = await populatedFixture();
    const result = await c.dataRights.export();

    for (const user of result.users) {
      expect(user).not.toHaveProperty("passwordHash");
      expect(user).not.toHaveProperty("password_hash");
      expect(user).not.toHaveProperty("tokenHash");
      expect(user).not.toHaveProperty("sessions");
    }
    expect(result).not.toHaveProperty("sessions");
  });

  it("includes users with correct non-credential fields", async () => {
    const { c } = await populatedFixture();
    const result = await c.dataRights.export();

    expect(result.users).toHaveLength(1);
    const user = result.users[0]!;
    expect(user.email).toBeDefined();
    expect(user.displayName).toBeDefined();
    expect(user.confirmed).toBe(true);
    expect(user.workspaceId).toBeDefined();
  });

  it("includes auditEvents for the workspace", async () => {
    const { c } = await populatedFixture();
    const result = await c.dataRights.export();
    expect(result.auditEvents.length).toBeGreaterThan(0);
  });

  it("money amounts are serialised as minor-unit strings, not raw bigint", async () => {
    const { c } = await populatedFixture();
    const result = await c.dataRights.export();

    const amount = result.commitmentAmounts[0];
    expect(amount).toBeDefined();
    expect(typeof amount!.amount.minor).toBe("string");
    expect(amount!.amount.minor).toMatch(/^\d+$/);
  });
});
