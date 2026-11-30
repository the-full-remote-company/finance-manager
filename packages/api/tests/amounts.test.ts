import { formatMonth, parseMonth } from "@finance/core";
import { createDatabase, createPool, sql, type Database } from "@finance/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Context } from "../src/context.js";
import { appRouter } from "../src/router.js";
import { registerConfirmedWorkspace } from "./support/session.js";

/**
 * T134: amounts.add / amounts.update / amounts.remove / overrides.set / overrides.remove,
 * per contracts/procedures.md.
 *
 * Key edge cases:
 * - EFFECTIVE_MONTH_TAKEN: two effective dates in the same calendar month
 * - LAST_AMOUNT: cannot remove the only amount
 * - AMOUNT_GAP: removal would leave the earliest active months uncovered
 * - Upsert: a second override.set for the same month replaces the first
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
  return registerConfirmedWorkspace(db, ownerDb, `amounts-${String(registrations)}@example.test`);
}

function callerWithToken(token: string, db: Database = appDb) {
  const ctx: Context = { db, sessionToken: token, ip: null };
  return appRouter.createCaller(ctx);
}

/** Current month as "YYYY-MM" */
function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

/** YYYY-MM-DD for the 1st of the given YYYY-MM month */
function firstOf(month: string): string {
  return `${month}-01`;
}

/** Add n months to a "YYYY-MM" string */
function addMonth(month: string, n: number): string {
  const idx = parseMonth(month) + n;
  return formatMonth(idx);
}

async function fixture() {
  const { token } = await registerWorkspace();
  const c = callerWithToken(token);

  const account = await c.accounts.create({ name: "Girokonto" });
  const category = await c.categories.create({ name: "Wohnen", direction: "expense" });
  const today = firstOf(currentMonth());

  const commitment = await c.commitments.create({
    name: "Miete",
    direction: "expense",
    kind: "expense",
    categoryId: category.id,
    sourceAccountId: account.id,
    rhythm: "monthly",
    startDate: today,
    initialAmount: { minor: "90000", currency: "EUR" },
  });

  const full = await c.commitments.get({ id: commitment.id });
  const initialAmountId = full.amounts[0]!.id;

  return { c, commitmentId: commitment.id, initialAmountId, today };
}

describe("amounts.add", () => {
  it("adds a new effective-dated amount and returns its id", async () => {
    const { c, commitmentId } = await fixture();
    const nextMonth = firstOf(addMonth(currentMonth(), 1));

    const result = await c.amounts.add({
      commitmentId,
      effectiveFrom: nextMonth,
      amount: { minor: "95000", currency: "EUR" },
    });
    expect(result.id).toBeDefined();

    const full = await c.commitments.get({ id: commitmentId });
    expect(full.amounts).toHaveLength(2);
  });

  it("EFFECTIVE_MONTH_TAKEN: two effective dates in the same calendar month (edge case)", async () => {
    const { c, commitmentId, today } = await fixture();
    // today is "YYYY-MM-01"; try the 15th of the same month
    const sameMontDifferentDay = today.slice(0, 7) + "-15";

    await expect(
      c.amounts.add({
        commitmentId,
        effectiveFrom: sameMontDifferentDay,
        amount: { minor: "95000", currency: "EUR" },
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      cause: { appCode: "EFFECTIVE_MONTH_TAKEN" },
    });
  });

  it("NOT_FOUND for a commitment in another workspace", async () => {
    const { c } = await fixture();
    const { commitmentId: otherId } = await fixture();

    await expect(
      c.amounts.add({
        commitmentId: otherId,
        effectiveFrom: firstOf(addMonth(currentMonth(), 1)),
        amount: { minor: "50000", currency: "EUR" },
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("amounts.remove", () => {
  it("LAST_AMOUNT: cannot remove the commitment's only amount", async () => {
    const { c, initialAmountId } = await fixture();

    await expect(c.amounts.remove({ id: initialAmountId })).rejects.toMatchObject({
      code: "CONFLICT",
      cause: { appCode: "LAST_AMOUNT" },
    });
  });

  it("AMOUNT_GAP: removing an amount that covers the start month is refused", async () => {
    const { c, commitmentId, initialAmountId } = await fixture();
    const nextMonth = firstOf(addMonth(currentMonth(), 1));

    // Add a second amount in the future
    await c.amounts.add({
      commitmentId,
      effectiveFrom: nextMonth,
      amount: { minor: "95000", currency: "EUR" },
    });

    // Removing the initial amount (the one at startMonth) would leave the
    // current month uncovered — gap at startMonth.
    await expect(c.amounts.remove({ id: initialAmountId })).rejects.toMatchObject({
      code: "CONFLICT",
      cause: { appCode: "AMOUNT_GAP" },
    });
  });

  it("removes a later amount without a gap", async () => {
    const { c, commitmentId } = await fixture();
    const nextMonth = firstOf(addMonth(currentMonth(), 1));

    const { id: newId } = await c.amounts.add({
      commitmentId,
      effectiveFrom: nextMonth,
      amount: { minor: "95000", currency: "EUR" },
    });

    await expect(c.amounts.remove({ id: newId })).resolves.toEqual({ ok: true });

    const full = await c.commitments.get({ id: commitmentId });
    expect(full.amounts).toHaveLength(1);
  });
});

describe("overrides.set / overrides.remove", () => {
  it("sets an override for the current month", async () => {
    const { c, commitmentId } = await fixture();
    const month = currentMonth();

    const result = await c.overrides.set({
      commitmentId,
      month,
      amount: { minor: "50000", currency: "EUR" },
    });
    expect(result.id).toBeDefined();

    const full = await c.commitments.get({ id: commitmentId });
    expect(full.overrides).toHaveLength(1);
    expect(full.overrides[0]!.amount.minor).toBe("50000");
  });

  it("edge case: a second override.set for the same month replaces the first (upsert, no duplicate)", async () => {
    const { c, commitmentId } = await fixture();
    const month = currentMonth();

    await c.overrides.set({
      commitmentId,
      month,
      amount: { minor: "50000", currency: "EUR" },
    });
    await c.overrides.set({
      commitmentId,
      month,
      amount: { minor: "60000", currency: "EUR" },
    });

    const full = await c.commitments.get({ id: commitmentId });
    // Must have exactly 1 override — the second replaces the first.
    expect(full.overrides).toHaveLength(1);
    expect(full.overrides[0]!.amount.minor).toBe("60000");
  });

  it("removes an override", async () => {
    const { c, commitmentId } = await fixture();
    const month = currentMonth();

    const { id } = await c.overrides.set({
      commitmentId,
      month,
      amount: { minor: "50000", currency: "EUR" },
    });
    await expect(c.overrides.remove({ id })).resolves.toEqual({ ok: true });

    const full = await c.commitments.get({ id: commitmentId });
    expect(full.overrides).toHaveLength(0);
  });

  it("MONTH_NOT_ACTIVE: override on a month before the commitment's start", async () => {
    const { c, commitmentId } = await fixture();
    const beforeStart = addMonth(currentMonth(), -2);

    await expect(
      c.overrides.set({
        commitmentId,
        month: beforeStart,
        amount: { minor: "50000", currency: "EUR" },
      }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      cause: { appCode: "MONTH_NOT_ACTIVE" },
    });
  });

  it("NOT_FOUND for an override in another workspace", async () => {
    const { c } = await fixture();
    const { c: c2, commitmentId: otherId } = await fixture();
    const month = currentMonth();

    const { id } = await c2.overrides.set({
      commitmentId: otherId,
      month,
      amount: { minor: "50000", currency: "EUR" },
    });

    await expect(c.overrides.remove({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
