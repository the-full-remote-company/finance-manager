import { formatMonth, parseMonth } from "@finance/core";
import { createDatabase, createPool, sql, type Database } from "@finance/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Context } from "../src/context.js";
import { appRouter } from "../src/router.js";
import { registerConfirmedWorkspace } from "./support/session.js";

/**
 * `transfers.month`, per contracts/procedures.md. (T121)
 *
 * - `MONTH_OUT_OF_HORIZON` outside the rolling window
 * - `retrievedAt` present on every response
 * - no `presentation` parameter (always cash view, OQ-2)
 * - grouping by destination and share application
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
  return registerConfirmedWorkspace(db, ownerDb, `transfers-${String(registrations)}@example.test`);
}

function callerWithToken(token: string, db: Database = appDb) {
  const ctx: Context = { db, sessionToken: token, ip: null };
  return appRouter.createCaller(ctx);
}

async function fixture() {
  const { token } = await registerWorkspace();
  const c = callerWithToken(token);

  const source = await c.accounts.create({ name: "Girokonto" });
  const dest = await c.accounts.create({ name: "Depot" });
  const category = await c.categories.create({ name: "Sparen", direction: "expense" });

  const today = new Date().toISOString().slice(0, 10);

  return { c, sourceId: source.id, destId: dest.id, categoryId: category.id, today };
}

describe("transfers.month", () => {
  it("rejects a month outside the rolling horizon with MONTH_OUT_OF_HORIZON", async () => {
    const { c } = await fixture();
    const horizon = await c.dashboard.horizon();
    const pastHorizon = formatMonth(parseMonth(horizon.firstMonth) - 1);

    await expect(c.transfers.month({ month: pastHorizon })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      cause: { appCode: "MONTH_OUT_OF_HORIZON" },
    });
  });

  it("returns empty destinations when no commitment has a transfer account", async () => {
    const { c, sourceId, categoryId, today } = await fixture();

    await c.commitments.create({
      name: "Miete",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "95000", currency: "EUR" },
    });

    const horizon = await c.dashboard.horizon();
    const result = await c.transfers.month({ month: horizon.currentMonth });

    expect(result.destinations).toHaveLength(0);
    expect(result.retrievedAt).toBeDefined();
  });

  it("includes a commitment with a transfer destination and correct amounts", async () => {
    const { c, sourceId, destId, categoryId, today } = await fixture();

    await c.commitments.create({
      name: "ETF-Sparplan",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      transferAccountId: destId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "20000", currency: "EUR" },
    });

    const horizon = await c.dashboard.horizon();
    const result = await c.transfers.month({ month: horizon.currentMonth });

    expect(result.destinations).toHaveLength(1);
    const dest = result.destinations[0]!;
    expect(dest.accountName).toBe("Depot");
    expect(dest.lines).toHaveLength(1);
    expect(dest.lines[0]!.name).toBe("ETF-Sparplan");
    expect(dest.lines[0]!.fullAmount.minor).toBe("20000");
    expect(dest.lines[0]!.amount.minor).toBe("20000");
    expect(dest.total.minor).toBe("20000");
  });

  it("applies share percentage: 50% of 4001 minor units → 2001 (half-up)", async () => {
    const { c, sourceId, destId, categoryId, today } = await fixture();

    await c.commitments.create({
      name: "Halber Sparplan",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      transferAccountId: destId,
      sharePercent: 50,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "4001", currency: "EUR" },
    });

    const horizon = await c.dashboard.horizon();
    const result = await c.transfers.month({ month: horizon.currentMonth });

    const line = result.destinations[0]!.lines[0]!;
    expect(line.sharePercent).toBe(50);
    expect(line.fullAmount.minor).toBe("4001");
    expect(line.amount.minor).toBe("2001");
  });

  it("groups two commitments to the same destination into one (FR-036)", async () => {
    const { c, sourceId, destId, categoryId, today } = await fixture();

    await c.commitments.create({
      name: "Sparplan A",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      transferAccountId: destId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "10000", currency: "EUR" },
    });
    await c.commitments.create({
      name: "Sparplan B",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      transferAccountId: destId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "20000", currency: "EUR" },
    });

    const horizon = await c.dashboard.horizon();
    const result = await c.transfers.month({ month: horizon.currentMonth });

    expect(result.destinations).toHaveLength(1);
    expect(result.destinations[0]!.lines).toHaveLength(2);
    expect(result.destinations[0]!.total.minor).toBe("30000");
  });

  it("FR-039b: total equals sum of displayed line amounts", async () => {
    const { c, sourceId, destId, categoryId, today } = await fixture();

    // 4001 at 50% → 2001 (rounds up). Two such lines → total = 4002.
    for (const name of ["X", "Y"]) {
      await c.commitments.create({
        name,
        direction: "expense",
        kind: "expense",
        categoryId,
        sourceAccountId: sourceId,
        transferAccountId: destId,
        sharePercent: 50,
        rhythm: "monthly",
        startDate: today,
        initialAmount: { minor: "4001", currency: "EUR" },
      });
    }

    const horizon = await c.dashboard.horizon();
    const result = await c.transfers.month({ month: horizon.currentMonth });

    const dest = result.destinations[0]!;
    const sumOfLines = dest.lines.reduce(
      (acc, l) => acc + BigInt(l.amount.minor),
      0n,
    );
    expect(BigInt(dest.total.minor)).toBe(sumOfLines);
  });

  it("retrievedAt is an ISO 8601 timestamp", async () => {
    const { c } = await fixture();
    const horizon = await c.dashboard.horizon();
    const result = await c.transfers.month({ month: horizon.currentMonth });
    expect(new Date(result.retrievedAt).toISOString()).toBe(result.retrievedAt);
  });

  it("two destinations each receive their own lines (story 6 independent test)", async () => {
    const { c, sourceId, destId, categoryId, today } = await fixture();
    const dest2 = await c.accounts.create({ name: "Sparkasse" });

    await c.commitments.create({
      name: "Zu Depot A",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      transferAccountId: destId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "10000", currency: "EUR" },
    });
    await c.commitments.create({
      name: "Zu Depot B",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      transferAccountId: destId,
      sharePercent: 100,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "20000", currency: "EUR" },
    });
    await c.commitments.create({
      name: "Zu Sparkasse",
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: sourceId,
      transferAccountId: dest2.id,
      sharePercent: 100,
      rhythm: "monthly",
      startDate: today,
      initialAmount: { minor: "30000", currency: "EUR" },
    });

    const horizon = await c.dashboard.horizon();
    const result = await c.transfers.month({ month: horizon.currentMonth });

    expect(result.destinations).toHaveLength(2);
    const depot = result.destinations.find((d) => d.accountId === destId)!;
    const sparkasse = result.destinations.find((d) => d.accountId === dest2.id)!;
    expect(depot.lines).toHaveLength(2);
    expect(depot.total.minor).toBe("30000");
    expect(sparkasse.lines).toHaveLength(1);
    expect(sparkasse.total.minor).toBe("30000");
  });
});
