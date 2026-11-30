import { describe, expect, it } from "vitest";
import { aggregateMonth, type AggregateInput } from "../../src/dashboard/aggregate.js";
import { monthOfIsoDate } from "../../src/time/year-month.js";

/**
 * T127: projection boundary rules, confirmed through `aggregateMonth` so the
 * full pipeline is exercised, not only `isActiveInMonth` in isolation.
 *
 * FR-026: a commitment is active in every whole month between its start date
 * and end date, inclusive.
 * FR-026a: the month of a mid-month start or end date counts in full — no
 * proration, ever.
 * Edge case: a commitment whose start and end date fall in the same calendar
 * month is active for that one month.
 */

const EUR = "EUR";
const MAR_2026 = monthOfIsoDate("2026-03-01"); // 2026-03
const FEB_2026 = monthOfIsoDate("2026-02-01"); // 2026-02
const APR_2026 = monthOfIsoDate("2026-04-01"); // 2026-04

function income(
  id: string,
  startMonth: number,
  endMonth: number | null,
  amountMinor: bigint,
): AggregateInput {
  return {
    month: MAR_2026,
    presentation: "cash",
    currency: EUR,
    commitments: [
      {
        id,
        name: "Test",
        direction: "income",
        kind: "expense",
        categoryId: "cat",
        categoryName: "Cat",
        rhythm: "monthly",
        anchorMonth: null,
        startMonth,
        endMonth,
      },
    ],
    amounts: [
      { commitmentId: id, effectiveMonth: startMonth, amountMinor, currency: EUR },
    ],
    overrides: [],
  };
}

describe("projection boundary rules (FR-026, FR-026a)", () => {
  it("month before the start month: commitment is excluded from all totals", () => {
    // Start month is March, target month is February — the commitment must not appear.
    const result = aggregateMonth({
      ...income("c1", MAR_2026, null, 100_00n),
      month: FEB_2026,
    });
    expect(result.income.lines).toHaveLength(0);
    expect(result.income.total.minor).toBe(0n);
  });

  it("the start month itself: commitment is included at its full amount (FR-026a)", () => {
    // start_date = 2026-03-15 (mid-month) → startMonth = March 2026.
    // The month of the start date is active at full amount, never prorated.
    const startMonth = monthOfIsoDate("2026-03-15");
    const result = aggregateMonth({
      ...income("c1", startMonth, null, 100_00n),
      month: startMonth,
    });
    expect(result.income.lines).toHaveLength(1);
    expect(result.income.total.minor).toBe(100_00n);
  });

  it("the end month: commitment is still included (inclusive boundary, FR-026)", () => {
    const endMonth = monthOfIsoDate("2026-03-28"); // mid-month end date, still March
    const result = aggregateMonth({
      ...income("c1", FEB_2026, endMonth, 100_00n),
      month: endMonth,
    });
    expect(result.income.lines).toHaveLength(1);
    expect(result.income.total.minor).toBe(100_00n);
  });

  it("month after the end month: commitment is excluded and totals drop to zero", () => {
    // end_date = 2026-03-15 → endMonth = March 2026.
    // April should not include the commitment.
    const endMonth = monthOfIsoDate("2026-03-15");
    const result = aggregateMonth({
      ...income("c1", FEB_2026, endMonth, 100_00n),
      month: APR_2026,
    });
    expect(result.income.lines).toHaveLength(0);
    expect(result.income.total.minor).toBe(0n);
  });

  it("edge case: start and end date in the same calendar month — active for that month", () => {
    // A one-month contract: starts 2026-03-01, ends 2026-03-31.
    // Both reduce to March 2026. The commitment must appear in March.
    const startMonth = monthOfIsoDate("2026-03-01");
    const endMonth = monthOfIsoDate("2026-03-31");
    expect(startMonth).toBe(endMonth); // same index
    const result = aggregateMonth({
      ...income("c1", startMonth, endMonth, 100_00n),
      month: MAR_2026,
    });
    expect(result.income.lines).toHaveLength(1);
    expect(result.income.total.minor).toBe(100_00n);
  });

  it("edge case: start and end on the same day — still active for that month", () => {
    const month = monthOfIsoDate("2026-03-15");
    const result = aggregateMonth({
      ...income("c1", month, month, 50_00n),
      month,
    });
    expect(result.income.lines).toHaveLength(1);
    expect(result.income.total.minor).toBe(50_00n);
  });
});
