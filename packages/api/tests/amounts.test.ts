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

/**
 * Feature 005, User Story 2. Feature 001 listed these tests as done (T134),
 * but none existed, and no screen used the procedure
 * (specs/005-exact-amount-entry/research.md, R7).
 */
describe("amounts.update", () => {
  /** 900,00 € from two months ago and 945,00 € from this month. */
  async function twoAmounts() {
    const { c, commitmentId: template } = await fixture();
    const { categoryId, sourceAccountId } = await c.commitments.get({ id: template });
    const { id: commitmentId } = await c.commitments.create({
      name: "Miete alt",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId,
      rhythm: "monthly",
      startDate: firstOf(addMonth(currentMonth(), -2)),
      initialAmount: { minor: "90000", currency: "EUR" },
    });
    await c.amounts.add({
      commitmentId,
      effectiveFrom: firstOf(currentMonth()),
      amount: { minor: "94500", currency: "EUR" },
    });
    const { amounts } = await c.commitments.get({ id: commitmentId });
    const past = amounts.find((entry) => entry.amount.minor === "90000")!;
    const current = amounts.find((entry) => entry.amount.minor === "94500")!;
    return { c, commitmentId, past, current };
  }

  it("changes the only amount and adds no second entry (FR-012, FR-013)", async () => {
    const { c, commitmentId, initialAmountId, today } = await fixture();

    await expect(
      c.amounts.update({ id: initialAmountId, amount: { minor: "300000", currency: "EUR" } }),
    ).resolves.toEqual({ ok: true });

    const { amounts } = await c.commitments.get({ id: commitmentId });
    expect(amounts).toEqual([
      { id: initialAmountId, effectiveFrom: today, amount: { minor: "300000", currency: "EUR" } },
    ]);
  });

  it("changes a past amount and leaves its date and the later amount alone (FR-014)", async () => {
    const { c, commitmentId, past, current } = await twoAmounts();

    await c.amounts.update({ id: past.id, amount: { minor: "91000", currency: "EUR" } });

    const { amounts } = await c.commitments.get({ id: commitmentId });
    expect(amounts).toHaveLength(2);
    expect(amounts).toContainEqual({ ...past, amount: { minor: "91000", currency: "EUR" } });
    expect(amounts).toContainEqual(current);
  });

  it("changes a later amount and leaves the earlier one alone (FR-014)", async () => {
    const { c, commitmentId, past, current } = await twoAmounts();

    await c.amounts.update({ id: current.id, amount: { minor: "0", currency: "EUR" } });

    const { amounts } = await c.commitments.get({ id: commitmentId });
    expect(amounts).toHaveLength(2);
    expect(amounts).toContainEqual(past);
    expect(amounts).toContainEqual({ ...current, amount: { minor: "0", currency: "EUR" } });
  });

  it("refuses a negative amount and keeps the figure", async () => {
    const { c, commitmentId, initialAmountId } = await fixture();

    await expect(
      c.amounts.update({ id: initialAmountId, amount: { minor: "-1", currency: "EUR" } }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST", cause: { name: "ZodError" } });

    const { amounts } = await c.commitments.get({ id: commitmentId });
    expect(amounts.map((entry) => entry.amount.minor)).toEqual(["90000"]);
  });

  it("NOT_FOUND for an amount in another workspace, which stays unchanged", async () => {
    const { c } = await fixture();
    const other = await fixture();

    await expect(
      c.amounts.update({
        id: other.initialAmountId,
        amount: { minor: "1", currency: "EUR" },
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const { amounts } = await other.c.commitments.get({ id: other.commitmentId });
    expect(amounts.map((entry) => entry.amount.minor)).toEqual(["90000"]);
  });
});

/**
 * Feature 005, T032: without a sort order, the database may return a changed
 * row last, and the entries swap places on the screen.
 */
describe("order of the amounts in commitments.get", () => {
  const eur = (minor: string) => ({ minor, currency: "EUR" as const });

  /** Starts two months ago; the later entries are added in the wrong order. */
  async function unordered() {
    const { c, commitmentId: template } = await fixture();
    const { categoryId, sourceAccountId } = await c.commitments.get({ id: template });
    const months = [-2, -1, 0].map((n) => addMonth(currentMonth(), n)) as [string, string, string];
    const { id: commitmentId } = await c.commitments.create({
      name: "Miete sortiert",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId,
      rhythm: "monthly",
      startDate: firstOf(months[0]),
      initialAmount: eur("90000"),
    });
    return { c, commitmentId, months };
  }

  it("lists the amounts by date, oldest first, also after an edit", async () => {
    const { c, commitmentId, months } = await unordered();
    const dates = async () =>
      (await c.commitments.get({ id: commitmentId })).amounts.map((entry) => entry.effectiveFrom);

    await c.amounts.add({ commitmentId, effectiveFrom: firstOf(months[2]), amount: eur("3") });
    await c.amounts.add({ commitmentId, effectiveFrom: firstOf(months[1]), amount: eur("2") });
    expect(await dates()).toEqual(months.map(firstOf));

    const { amounts } = await c.commitments.get({ id: commitmentId });
    await c.amounts.update({ id: amounts[0]!.id, amount: eur("91000") });
    expect(await dates()).toEqual(months.map(firstOf));
  });

  it("lists the single-month amounts by month, also after one is replaced", async () => {
    const { c, commitmentId, months } = await unordered();
    const shown = async () =>
      (await c.commitments.get({ id: commitmentId })).overrides.map((entry) => entry.month);

    for (const month of [months[2], months[0], months[1]]) {
      await c.overrides.set({ commitmentId, month, amount: eur("500") });
    }
    expect(await shown()).toEqual(months);

    await c.overrides.set({ commitmentId, month: months[0], amount: eur("600") });
    expect(await shown()).toEqual(months);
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

/**
 * Feature 005, FR-008. The browser refuses such an amount before sending it;
 * the limit exists here as well because other clients can call the API
 * directly (specs/005-exact-amount-entry/contracts/procedures.md).
 */
describe("upper limit for entered amounts (feature 005)", () => {
  const limit = { minor: "99999999999", currency: "EUR" };
  const tooLarge = { minor: "100000000000", currency: "EUR" };
  // errorFormatter reports a ZodError as VALIDATION_FAILED.
  const validationFailed = { code: "BAD_REQUEST", cause: { name: "ZodError" } };

  it("stores the limit exactly", async () => {
    const { c, commitmentId, initialAmountId } = await fixture();
    await c.amounts.update({ id: initialAmountId, amount: limit });

    const full = await c.commitments.get({ id: commitmentId });
    expect(full.amounts.map((entry) => entry.amount)).toEqual([limit]);
  });

  it("commitments.create refuses one cent more and creates nothing", async () => {
    const { c, commitmentId, today } = await fixture();
    const existing = await c.commitments.get({ id: commitmentId });

    await expect(
      c.commitments.create({
        name: "Zu hoch",
        direction: "expense",
        kind: "expense",
        categoryId: existing.categoryId,
        sourceAccountId: existing.sourceAccountId,
        rhythm: "monthly",
        startDate: today,
        initialAmount: tooLarge,
      }),
    ).rejects.toMatchObject(validationFailed);
    expect(await c.commitments.list({})).toHaveLength(1);
  });

  it("amounts.add refuses one cent more and adds nothing", async () => {
    const { c, commitmentId } = await fixture();
    await expect(
      c.amounts.add({
        commitmentId,
        effectiveFrom: firstOf(addMonth(currentMonth(), 1)),
        amount: tooLarge,
      }),
    ).rejects.toMatchObject(validationFailed);
    expect((await c.commitments.get({ id: commitmentId })).amounts).toHaveLength(1);
  });

  it("amounts.update refuses one cent more and keeps the figure", async () => {
    const { c, commitmentId, initialAmountId } = await fixture();
    await expect(c.amounts.update({ id: initialAmountId, amount: tooLarge })).rejects.toMatchObject(
      validationFailed,
    );

    const full = await c.commitments.get({ id: commitmentId });
    expect(full.amounts.map((entry) => entry.amount.minor)).toEqual(["90000"]);
  });

  it("overrides.set refuses one cent more and sets nothing", async () => {
    const { c, commitmentId } = await fixture();
    await expect(
      c.overrides.set({ commitmentId, month: currentMonth(), amount: tooLarge }),
    ).rejects.toMatchObject(validationFailed);
    expect((await c.commitments.get({ id: commitmentId })).overrides).toHaveLength(0);
  });
});
