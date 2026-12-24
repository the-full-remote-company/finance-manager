import { describe, expect, it } from "vitest";
import {
  aggregateMonth,
  type AggregateAmount,
  type AggregateCommitment,
  type AggregateOverride,
  type Presentation,
} from "../../src/dashboard/aggregate.js";
import { aggregateOutlook, type OutlookInput } from "../../src/dashboard/outlook.js";
import { formatMonth, parseMonth } from "../../src/time/year-month.js";

/**
 * Feature 010, FR-024 to FR-027. Every month is compared with `aggregateMonth`,
 * the calculation of the summary, and not with numbers copied from the outlook.
 */

const FIRST = parseMonth("2026-12");
const VIEWS: readonly Presentation[] = ["cash", "smoothed"];

type Entry = Partial<
  Omit<AggregateCommitment, "id" | "anchorMonth" | "startMonth" | "endMonth">
> & {
  minor: bigint;
  anchor?: string;
  start?: string;
  end?: string;
};

/** Commitments by id, each with one amount from its start on. */
function household(
  entries: Record<string, Entry>,
  overrides: readonly AggregateOverride[] = [],
  laterAmounts: readonly AggregateAmount[] = [],
): Omit<OutlookInput, "presentation"> {
  const commitments: AggregateCommitment[] = [];
  const amounts: AggregateAmount[] = [...laterAmounts];
  for (const [id, { minor, anchor, start = "2025-01", end, ...more }] of Object.entries(entries)) {
    commitments.push({
      id,
      name: id,
      direction: "expense",
      kind: "expense",
      categoryId: "category",
      categoryName: "Kategorie",
      rhythm: "monthly",
      anchorMonth: anchor === undefined ? null : parseMonth(anchor),
      startMonth: parseMonth(start),
      endMonth: end === undefined ? null : parseMonth(end),
      ...more,
    });
    amounts.push({
      commitmentId: id,
      effectiveMonth: parseMonth(start),
      amountMinor: minor,
      currency: "EUR",
    });
  }
  return { firstMonth: FIRST, currency: "EUR", commitments, amounts, overrides };
}

/** The same twelve months, each asked for on its own. */
function monthByMonth({ firstMonth, ...rest }: OutlookInput) {
  return Array.from({ length: 12 }, (_, index) => {
    const { month, income, combinedTotal, remaining } = aggregateMonth({
      ...rest,
      month: firstMonth + index,
    });
    return { month, income: income.total, combinedTotal, remaining };
  });
}

const highest = (input: OutlookInput) => {
  const { highestMonth } = aggregateOutlook(input);
  return highestMonth === null ? null : formatMonth(highestMonth);
};

const INCOME = { direction: "income", categoryId: "income" } as const;

const EVERY_RHYTHM = household(
  {
    salary: { ...INCOME, minor: 345_000n },
    rent: { minor: 121_501n },
    broadcast: { minor: 5_508n, rhythm: "quarterly", anchor: "2026-12" },
    bicycle: { minor: 9_500n, rhythm: "half_yearly", anchor: "2027-01" },
    car: { minor: 48_961n, rhythm: "yearly", anchor: "2027-02" },
    kitchen: { minor: 389_000n, rhythm: "one_off", anchor: "2027-04", start: "2027-04" },
    savings: { minor: 25_000n, kind: "reserve" },
  },
  // The first one also decides about the smoothed amounts of the two months after it.
  [
    {
      commitmentId: "broadcast",
      month: parseMonth("2026-12"),
      amountMinor: 7_344n,
      currency: "EUR",
    },
    {
      commitmentId: "rent",
      month: parseMonth("2027-01"),
      amountMinor: 98_000n,
      currency: "EUR",
    },
  ],
  [
    {
      commitmentId: "rent",
      effectiveMonth: parseMonth("2027-06"),
      amountMinor: 130_000n,
      currency: "EUR",
    },
  ],
);

describe("aggregateOutlook", () => {
  it("returns the current month and the eleven after it, across the change of year", () => {
    const { months } = aggregateOutlook({ ...EVERY_RHYTHM, presentation: "cash" });
    expect(months.map(({ month }) => formatMonth(month))).toEqual([
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
      "2027-04",
      "2027-05",
      "2027-06",
      "2027-07",
      "2027-08",
      "2027-09",
      "2027-10",
      "2027-11",
    ]);
  });

  it.each(VIEWS)("equals the summary of every month, with every rhythm: %s", (presentation) => {
    const input = { ...EVERY_RHYTHM, presentation };
    const outlook = aggregateOutlook(input);
    expect(outlook.months).toEqual(monthByMonth(input));
    expect(outlook.presentation).toBe(presentation);
    expect(outlook.currency).toBe("EUR");
    // The example is one in which the months really differ.
    expect(new Set(outlook.months.map((month) => month.combinedTotal.minor)).size).toBeGreaterThan(
      2,
    );
    expect(outlook.months.some((month) => month.remaining.minor < 0n)).toBe(true);
  });

  it.each(VIEWS)("follows a start and an end inside the twelve months: %s", (presentation) => {
    const input = {
      ...household({
        firstJob: { ...INCOME, minor: 300_000n, end: "2027-03" },
        secondJob: { ...INCOME, minor: 320_000n, start: "2027-05" },
        course: { minor: 12_000n, start: "2027-02", end: "2027-08" },
        insurance: {
          minor: 30_000n,
          rhythm: "quarterly",
          anchor: "2027-01",
          start: "2027-03",
          end: "2027-09",
        },
      }),
      presentation,
    };
    const { months } = aggregateOutlook(input);
    expect(months).toEqual(monthByMonth(input));
    // One month between the two jobs has no income.
    expect(months.map(({ income }) => income.minor)).toEqual([
      ...Array<bigint>(4).fill(300_000n),
      0n,
      ...Array<bigint>(7).fill(320_000n),
    ]);
  });

  it.each(VIEWS)("spreads a single amount due before the twelve months: %s", (presentation) => {
    const input = {
      ...household({ insurance: { minor: 30_000n, rhythm: "quarterly", anchor: "2026-11" } }, [
        {
          commitmentId: "insurance",
          month: parseMonth("2026-11"),
          amountMinor: 60_000n,
          currency: "EUR",
        },
      ]),
      presentation,
    };
    const { months } = aggregateOutlook(input);
    expect(months).toEqual(monthByMonth(input));
    expect(months.slice(0, 3).map(({ combinedTotal }) => combinedTotal.minor)).toEqual(
      presentation === "smoothed" ? [20_000n, 20_000n, 10_000n] : [0n, 0n, 30_000n],
    );
  });

  describe("the most expensive month", () => {
    it("is the one with the largest expenses and reserves together", () => {
      const input = household({
        rent: { minor: 90_000n },
        car: { minor: 20_000n, rhythm: "yearly", anchor: "2027-02" },
        savings: { minor: 30_000n, kind: "reserve", rhythm: "yearly", anchor: "2027-07" },
      });
      expect(highest({ ...input, presentation: "cash" })).toBe("2027-07");
    });

    it("does not depend on the income", () => {
      const input = household({
        rent: { minor: 90_000n },
        car: { minor: 20_000n, rhythm: "yearly", anchor: "2027-02" },
        bonus: { ...INCOME, minor: 500_000n, rhythm: "yearly", anchor: "2027-05" },
      });
      expect(highest({ ...input, presentation: "cash" })).toBe("2027-02");
    });

    it("is the first one if several are equal", () => {
      const input = household({
        rent: { minor: 90_000n },
        insurance: { minor: 30_000n, rhythm: "quarterly", anchor: "2027-01" },
      });
      expect(highest({ ...input, presentation: "cash" })).toBe("2027-01");
    });

    it("does not exist if all twelve are equal", () => {
      const input = household({
        salary: { ...INCOME, minor: 300_000n },
        rent: { minor: 90_000n },
        insurance: { minor: 30_000n, rhythm: "quarterly", anchor: "2027-01" },
      });
      expect(highest({ ...input, presentation: "smoothed" })).toBeNull();
    });
  });

  it("works without any income", () => {
    const input = { ...household({ rent: { minor: 90_000n } }), presentation: "cash" as const };
    const { months } = aggregateOutlook(input);
    expect(months).toEqual(monthByMonth(input));
    expect(months.every(({ remaining }) => remaining.minor === -90_000n)).toBe(true);
  });

  it("returns twelve months of zero without any commitment", () => {
    const outlook = aggregateOutlook({ ...household({}), presentation: "cash" });
    const zero = { minor: 0n, currency: "EUR" };
    expect(outlook.months).toHaveLength(12);
    for (const { income, combinedTotal, remaining } of outlook.months) {
      expect([income, combinedTotal, remaining]).toEqual([zero, zero, zero]);
    }
    expect(outlook.highestMonth).toBeNull();
  });
});
