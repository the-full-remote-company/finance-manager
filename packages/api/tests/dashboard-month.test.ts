import { addMonths, formatMonth, parseMonth } from "@finance/core";
import { createDatabase, createPool, sql, type Database } from "@finance/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Context } from "../src/context.js";
import { appRouter } from "../src/router.js";
import { registerConfirmedWorkspace } from "./support/session.js";

/**
 * `dashboard.month` and `dashboard.horizon`, per contracts/procedures.md.
 * `MONTH_OUT_OF_HORIZON` outside the rolling window; `retrievedAt` present on
 * every response; presentation is a request parameter, never server state
 * (T089).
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

async function registerWorkspace(
  db: Database = appDb,
): Promise<{ token: string; workspaceId: string }> {
  registrations += 1;
  return registerConfirmedWorkspace(db, ownerDb, `tester-${String(registrations)}@example.test`);
}

function callerWithToken(token: string, db: Database = appDb) {
  const ctx: Context = { db, sessionToken: token, ip: null };
  return appRouter.createCaller(ctx);
}

async function fixture() {
  const { token } = await registerWorkspace();
  const c = callerWithToken(token);
  const account = await c.accounts.create({ name: "Girokonto" });
  const expenseCategory = await c.categories.create({ name: "Wohnen", direction: "expense" });
  const incomeCategory = await c.categories.create({ name: "Gehalt", direction: "income" });
  return {
    c,
    accountId: account.id,
    expenseCategoryId: expenseCategory.id,
    incomeCategoryId: incomeCategory.id,
  };
}

describe("dashboard.horizon", () => {
  it("returns the rolling 24-month window around the current month", async () => {
    const { token } = await registerWorkspace();
    const c = callerWithToken(token);

    const horizon = await c.dashboard.horizon();

    const current = parseMonth(horizon.currentMonth);
    expect(parseMonth(horizon.firstMonth)).toBe(addMonths(current, -12));
    expect(parseMonth(horizon.lastMonth)).toBe(addMonths(current, 11));
  });
});

describe("dashboard.month", () => {
  it("rejects a month outside the rolling horizon: MONTH_OUT_OF_HORIZON", async () => {
    const { c } = await fixture();
    const horizon = await c.dashboard.horizon();
    const pastHorizon = formatMonth(parseMonth(horizon.firstMonth) - 1);

    await expect(
      c.dashboard.month({ month: pastHorizon, presentation: "cash" }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      cause: { appCode: "MONTH_OUT_OF_HORIZON" },
    });
  });

  it("accepts the first and last month of the horizon", async () => {
    const { c } = await fixture();
    const horizon = await c.dashboard.horizon();

    await expect(
      c.dashboard.month({ month: horizon.firstMonth, presentation: "cash" }),
    ).resolves.toBeDefined();
    await expect(
      c.dashboard.month({ month: horizon.lastMonth, presentation: "cash" }),
    ).resolves.toBeDefined();
  });

  it("stamps every response with retrievedAt", async () => {
    const { c } = await fixture();
    const horizon = await c.dashboard.horizon();

    const before = Date.now();
    const result = await c.dashboard.month({ month: horizon.currentMonth, presentation: "cash" });
    const after = Date.now();

    const retrievedAt = Date.parse(result.retrievedAt);
    expect(retrievedAt).toBeGreaterThanOrEqual(before);
    expect(retrievedAt).toBeLessThanOrEqual(after);
  });

  it("treats presentation as a request parameter, never server state: two requests in a row may differ", async () => {
    const { c } = await fixture();
    const horizon = await c.dashboard.horizon();

    const cash = await c.dashboard.month({ month: horizon.currentMonth, presentation: "cash" });
    expect(cash.presentation).toBe("cash");

    const smoothed = await c.dashboard.month({
      month: horizon.currentMonth,
      presentation: "smoothed",
    });
    expect(smoothed.presentation).toBe("smoothed");

    // A second "cash" request is identical to the first: the smoothed request
    // in between did not mutate anything server-side.
    const cashAgain = await c.dashboard.month({
      month: horizon.currentMonth,
      presentation: "cash",
    });
    expect(cashAgain.presentation).toBe("cash");
    expect(cashAgain.expenseTotal).toEqual(cash.expenseTotal);
  });

  it("totals a month's income, expense categories and remaining (FR-031)", async () => {
    const { c, accountId, expenseCategoryId, incomeCategoryId } = await fixture();
    const horizon = await c.dashboard.horizon();
    const startDate = `${horizon.currentMonth}-01`;

    await c.commitments.create({
      name: "Gehalt",
      direction: "income",
      kind: "expense",
      categoryId: incomeCategoryId,
      sourceAccountId: accountId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate,
      initialAmount: { minor: "300000", currency: "EUR" },
    });
    await c.commitments.create({
      name: "Miete",
      direction: "expense",
      kind: "expense",
      categoryId: expenseCategoryId,
      sourceAccountId: accountId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate,
      initialAmount: { minor: "95000", currency: "EUR" },
    });

    const result = await c.dashboard.month({ month: horizon.currentMonth, presentation: "cash" });

    expect(result.income.total).toEqual({ minor: "300000", currency: "EUR" });
    expect(result.expenseTotal).toEqual({ minor: "95000", currency: "EUR" });
    expect(result.remaining).toEqual({ minor: "205000", currency: "EUR" });
    const housing = result.expenseCategories.find((cat) => cat.categoryId === expenseCategoryId);
    expect(housing?.total).toEqual({ minor: "95000", currency: "EUR" });
    expect(housing?.percentOfIncome).toEqual({ numerator: "95000", denominator: "300000" });
  });

  it("another workspace's commitments never appear (Article I)", async () => {
    const { c } = await fixture();
    const other = await fixture();
    const horizon = await c.dashboard.horizon();
    const startDate = `${horizon.currentMonth}-01`;

    await other.c.commitments.create({
      name: "Fremde Miete",
      direction: "expense",
      kind: "expense",
      categoryId: other.expenseCategoryId,
      sourceAccountId: other.accountId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate,
      initialAmount: { minor: "50000", currency: "EUR" },
    });

    const result = await c.dashboard.month({ month: horizon.currentMonth, presentation: "cash" });
    expect(result.expenseCategories).toHaveLength(0);
    expect(result.expenseTotal).toEqual({ minor: "0", currency: "EUR" });
  });
});

/**
 * Feature 011: a single amount replaces the charge of its whole period, so the
 * smoothed view divides it over all months of that period. One that is left in
 * a month in which nothing is due counts in neither view.
 */
describe("dashboard.month with a single amount", () => {
  type Setup = Awaited<ReturnType<typeof fixture>>;

  const eur = (minor: string) => ({ minor, currency: "EUR" });

  async function months(c: Setup["c"]) {
    const current = parseMonth((await c.dashboard.horizon()).currentMonth);
    return (offset: number) => formatMonth(addMonths(current, offset));
  }

  const KINDS = {
    expense: { direction: "expense", kind: "expense" },
    reserve: { direction: "expense", kind: "reserve" },
    income: { direction: "income", kind: "expense" },
  } as const;

  /** 300,00 € per charge. */
  async function commit(
    { c, accountId, expenseCategoryId, incomeCategoryId }: Setup,
    options: {
      type?: keyof typeof KINDS;
      rhythm: "monthly" | "quarterly" | "yearly";
      startMonth: string;
      anchorMonth?: string;
    },
  ): Promise<string> {
    const { type = "expense", rhythm, startMonth, anchorMonth } = options;
    const { id } = await c.commitments.create({
      name: "Versicherung",
      ...KINDS[type],
      categoryId: type === "income" ? incomeCategoryId : expenseCategoryId,
      sourceAccountId: accountId,
      sharePercent: 100,
      rhythm,
      anchorMonth,
      startDate: `${startMonth}-01`,
      initialAmount: eur("30000"),
    });
    return id;
  }

  /** The total of one month for the workspace's only commitment, in cents. */
  async function totals(
    c: Setup["c"],
    presentation: "cash" | "smoothed",
    monthList: string[],
    type: keyof typeof KINDS = "expense",
  ): Promise<string[]> {
    const result: string[] = [];
    for (const month of monthList) {
      const data = await c.dashboard.month({ month, presentation });
      const total = {
        expense: data.expenseTotal,
        reserve: data.reservesTotal,
        income: data.income.total,
      }[type];
      result.push(total.minor);
    }
    return result;
  }

  it.each(["expense", "reserve", "income"] as const)(
    "spreads it over the whole period and leaves the cash view alone: %s (FR-001, FR-003, FR-005, FR-006)",
    async (type) => {
      const setup = await fixture();
      const { c } = setup;
      const at = await months(c);
      const commitmentId = await commit(setup, {
        type,
        rhythm: "quarterly",
        startMonth: at(-12),
        anchorMonth: at(0),
      });
      await c.overrides.set({ commitmentId, month: at(0), amount: eur("60000") });

      const shown = [-1, 0, 1, 2, 3].map(at);
      expect(await totals(c, "smoothed", shown, type)).toEqual([
        "10000",
        "20000",
        "20000",
        "20000",
        "10000",
      ]);
      expect(await totals(c, "cash", shown, type)).toEqual(["0", "60000", "0", "0", "30000"]);
    },
  );

  it("counts when the due month lies before the months that can be viewed (edge case)", async () => {
    const setup = await fixture();
    const { c } = setup;
    const at = await months(c);
    const commitmentId = await commit(setup, {
      rhythm: "yearly",
      startMonth: at(-14),
      anchorMonth: at(-14),
    });
    await c.overrides.set({ commitmentId, month: at(-14), amount: eur("60000") });

    expect(await totals(c, "smoothed", [-12, -3, -2].map(at))).toEqual(["5000", "5000", "2500"]);
  });

  it("shows the normal amount in the whole period again once it is removed (Story 1, scenario 3)", async () => {
    const setup = await fixture();
    const { c } = setup;
    const at = await months(c);
    const commitmentId = await commit(setup, {
      rhythm: "quarterly",
      startMonth: at(0),
      anchorMonth: at(0),
    });
    const { id } = await c.overrides.set({ commitmentId, month: at(0), amount: eur("60000") });
    await c.overrides.remove({ id });

    expect(await totals(c, "smoothed", [0, 1, 2].map(at))).toEqual(["10000", "10000", "10000"]);
  });

  it("spreads an amount of zero (Story 1, scenario 5)", async () => {
    const setup = await fixture();
    const { c } = setup;
    const at = await months(c);
    const commitmentId = await commit(setup, {
      rhythm: "quarterly",
      startMonth: at(0),
      anchorMonth: at(0),
    });
    await c.overrides.set({ commitmentId, month: at(0), amount: eur("0") });

    expect(await totals(c, "smoothed", [0, 1, 2, 3].map(at))).toEqual(["0", "0", "0", "10000"]);
  });

  it("ignores one that is left in a month in which nothing is due, until that month is due again (FR-004)", async () => {
    const setup = await fixture();
    const { c } = setup;
    const at = await months(c);
    const id = await commit(setup, { rhythm: "monthly", startMonth: at(0) });
    await c.overrides.set({ commitmentId: id, month: at(0), amount: eur("60000") });

    await c.commitments.update({ id, rhythm: "quarterly", anchorMonth: at(2) });
    const shown = [0, 1, 2].map(at);
    expect(await totals(c, "smoothed", shown)).toEqual(["10000", "10000", "10000"]);
    expect(await totals(c, "cash", shown)).toEqual(["0", "0", "30000"]);
    expect((await c.commitments.get({ id })).overrides).toMatchObject([
      { month: at(0), amount: eur("60000") },
    ]);

    await c.commitments.update({ id, anchorMonth: at(0) });
    expect(await totals(c, "smoothed", shown)).toEqual(["20000", "20000", "20000"]);
    expect(await totals(c, "cash", shown)).toEqual(["60000", "0", "0"]);
  });

  it("lets a leftover amount be removed (Story 2, scenario 2)", async () => {
    const setup = await fixture();
    const { c } = setup;
    const at = await months(c);
    const id = await commit(setup, { rhythm: "monthly", startMonth: at(0) });
    const override = await c.overrides.set({
      commitmentId: id,
      month: at(0),
      amount: eur("60000"),
    });
    await c.commitments.update({ id, rhythm: "quarterly", anchorMonth: at(2) });

    await c.overrides.remove({ id: override.id });
    expect((await c.commitments.get({ id })).overrides).toEqual([]);
  });
});
