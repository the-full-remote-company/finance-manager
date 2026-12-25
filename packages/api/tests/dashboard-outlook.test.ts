import { addMonths, formatMonth, parseMonth } from "@finance/core";
import { createDatabase, createPool, sql } from "@finance/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { appRouter } from "../src/router.js";
import { registerConfirmedWorkspace } from "./support/session.js";

/**
 * `dashboard.outlook`, per specs/010-design-foundation/contracts/outlook.md:
 * the next twelve months, each equal to what `dashboard.month` says about it.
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

/** Every query the app sends to the database, for rule 5. */
let queries = 0;
appPool.on("connect", (client) => {
  const send = client.query.bind(client) as (...parts: unknown[]) => unknown;
  client.query = ((...parts: unknown[]) => {
    queries += 1;
    return send(...parts);
  }) as typeof client.query;
});

afterAll(async () => {
  await appPool.end();
  await ownerPool.end();
});

beforeEach(async () => {
  await ownerDb.execute(sql`truncate table "workspaces" cascade`);
});

const VIEWS = ["cash", "smoothed"] as const;
const eur = (minor: string) => ({ minor, currency: "EUR" });

function callerWithToken(sessionToken: string | null) {
  return appRouter.createCaller({ db: appDb, sessionToken, ip: null });
}

let registrations = 0;

async function fixture() {
  registrations += 1;
  const email = `outlook-${String(registrations)}@example.test`;
  const { token } = await registerConfirmedWorkspace(appDb, ownerDb, email);
  const c = callerWithToken(token);
  const account = await c.accounts.create({ name: "Girokonto" });
  const expense = await c.categories.create({ name: "Wohnen", direction: "expense" });
  const income = await c.categories.create({ name: "Gehalt", direction: "income" });
  const current = parseMonth((await c.dashboard.horizon()).currentMonth);
  const at = (offset: number) => formatMonth(addMonths(current, offset));

  const commit = async (
    name: string,
    minor: string,
    options: {
      type?: "income" | "expense" | "reserve";
      rhythm?: "monthly" | "quarterly" | "half_yearly" | "yearly" | "one_off";
      due?: number;
      start?: number;
    } = {},
  ): Promise<string> => {
    const { type = "expense", rhythm = "monthly", due, start = -12 } = options;
    const { id } = await c.commitments.create({
      name,
      direction: type === "income" ? "income" : "expense",
      kind: type === "reserve" ? "reserve" : "expense",
      categoryId: type === "income" ? income.id : expense.id,
      sourceAccountId: account.id,
      sharePercent: 100,
      rhythm,
      anchorMonth: due === undefined ? undefined : at(due),
      startDate: `${at(start)}-01`,
      initialAmount: eur(minor),
    });
    return id;
  };
  return { c, at, commit };
}

type Setup = Awaited<ReturnType<typeof fixture>>;

/** The twelve months as `dashboard.month` gives them, one after the other. */
async function monthByMonth({ c, at }: Setup, presentation: (typeof VIEWS)[number]) {
  const months: unknown[] = [];
  for (let offset = 0; offset < 12; offset += 1) {
    const data = await c.dashboard.month({ month: at(offset), presentation });
    months.push({
      month: at(offset),
      income: data.income.total,
      combinedTotal: data.combinedTotal,
      remaining: data.remaining,
    });
  }
  return months;
}

/** A household with every rhythm, a change of amount and single amounts. */
async function createHousehold({ c, at, commit }: Setup): Promise<void> {
  await commit("Festgehalt", "345000", { type: "income" });
  const rent = await commit("Miete", "118000");
  const broadcast = await commit("Rundfunkbeitrag", "5508", { rhythm: "quarterly", due: 1 });
  // Due last month. Its period reaches into the first two of the twelve.
  const water = await commit("Wasser", "10001", { rhythm: "quarterly", due: -1 });
  await commit("Wartung", "9500", { rhythm: "half_yearly", due: 3 });
  await commit("Versicherung", "48960", { rhythm: "yearly", due: 2 });
  await commit("Küche", "389000", { rhythm: "one_off", due: 5, start: 5 });
  await commit("Notgroschen", "25000", { type: "reserve" });

  await c.amounts.add({
    commitmentId: rent,
    effectiveFrom: `${at(4)}-01`,
    amount: eur("121500"),
  });
  await c.overrides.set({ commitmentId: broadcast, month: at(1), amount: eur("7344") });
  await c.overrides.set({ commitmentId: water, month: at(-1), amount: eur("40000") });
}

describe("dashboard.outlook", () => {
  it.each(VIEWS)("equals dashboard.month for all twelve months (rule 2): %s", async (view) => {
    const setup = await fixture();
    await createHousehold(setup);

    const outlook = await setup.c.dashboard.outlook({ presentation: view });

    expect(outlook.months).toEqual(await monthByMonth(setup, view));
    expect(outlook.presentation).toBe(view);
    expect(outlook.currency).toBe("EUR");
    expect(outlook.highestMonth).toBe(setup.at(5));
    expect(outlook.months.some(({ remaining }) => remaining.minor.startsWith("-"))).toBe(true);
  });

  it("counts a single amount whose due month lies before the twelve months", async () => {
    const setup = await fixture();
    const id = await setup.commit("Versicherung", "30000", { rhythm: "quarterly", due: -1 });
    await setup.c.overrides.set({ commitmentId: id, month: setup.at(-1), amount: eur("60000") });

    const { months } = await setup.c.dashboard.outlook({ presentation: "smoothed" });
    expect(months.slice(0, 3).map(({ combinedTotal }) => combinedTotal.minor)).toEqual([
      "20000",
      "20000",
      "10000",
    ]);
  });

  it("starts with the current month of dashboard.horizon and ends with its last (rule 3)", async () => {
    const { c } = await fixture();
    const horizon = await c.dashboard.horizon();
    const { months } = await c.dashboard.outlook({ presentation: "cash" });
    expect(months).toHaveLength(12);
    expect(months[0]?.month).toBe(horizon.currentMonth);
    expect(months[11]?.month).toBe(horizon.lastMonth);
  });

  it("has no most expensive month if all are equal, and says when it was asked", async () => {
    const { c, commit } = await fixture();
    await commit("Miete", "90000");
    const before = Date.now();
    const { highestMonth, retrievedAt } = await c.dashboard.outlook({ presentation: "cash" });
    expect(highestMonth).toBeNull();
    expect(Date.parse(retrievedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(retrievedAt)).toBeLessThanOrEqual(Date.now());
  });

  it("never contains amounts of another workspace (rule 1, Article I)", async () => {
    const own = await fixture();
    const other = await fixture();
    await createHousehold(other);
    await own.commit("Miete", "90000");

    for (const view of VIEWS) {
      const { months } = await own.c.dashboard.outlook({ presentation: view });
      expect(months.map(({ combinedTotal }) => combinedTotal.minor)).toEqual(
        Array(12).fill("90000"),
      );
      expect(months.map(({ income }) => income.minor)).toEqual(Array(12).fill("0"));
    }
  });

  it("needs a session (rule 1)", async () => {
    await expect(
      callerWithToken(null).dashboard.outlook({ presentation: "cash" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("sends at most three queries of its own (rule 5)", async () => {
    const setup = await fixture();
    await createHousehold(setup);
    // `horizon` reads nothing, so it shows what every signed-in request costs.
    queries = 0;
    await setup.c.dashboard.horizon();
    const everyRequest = queries;
    queries = 0;
    await setup.c.dashboard.outlook({ presentation: "smoothed" });
    expect(everyRequest).toBeGreaterThan(0);
    expect(queries - everyRequest).toBe(3);
  });
});
