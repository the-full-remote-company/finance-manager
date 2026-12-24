import { describe, expect, it } from "vitest";
import { aggregateMonth, type AggregateCommitment } from "../../src/dashboard/aggregate.js";
import { parseMonth } from "../../src/time/year-month.js";

const JAN_2026 = parseMonth("2026-01");

function commitment(overrides: Partial<AggregateCommitment> = {}): AggregateCommitment {
  return {
    id: "c1",
    name: "Miete",
    direction: "expense",
    kind: "expense",
    categoryId: "cat-housing",
    categoryName: "Wohnen",
    rhythm: "monthly",
    anchorMonth: null,
    startMonth: parseMonth("2025-01"),
    endMonth: null,
    ...overrides,
  };
}

describe("aggregateMonth", () => {
  it("totals income with its own list (FR-034)", () => {
    const result = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [
        commitment({
          id: "salary",
          name: "Gehalt",
          direction: "income",
          kind: "expense",
          categoryId: "cat-income",
          categoryName: "Gehalt",
        }),
      ],
      amounts: [
        {
          commitmentId: "salary",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 300000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });

    expect(result.income.total).toEqual({ minor: 300000n, currency: "EUR" });
    expect(result.income.lines).toEqual([
      {
        commitmentId: "salary",
        name: "Gehalt",
        categoryId: "cat-income",
        amount: { minor: 300000n, currency: "EUR" },
      },
    ]);
  });

  it("sums per-category expense totals and the overall expense total (FR-031)", () => {
    const result = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [
        commitment({ id: "rent", categoryId: "housing", categoryName: "Wohnen" }),
        commitment({ id: "power", name: "Strom", categoryId: "housing", categoryName: "Wohnen" }),
        commitment({ id: "gym", name: "Fitness", categoryId: "leisure", categoryName: "Freizeit" }),
      ],
      amounts: [
        {
          commitmentId: "rent",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 95000n,
          currency: "EUR",
        },
        {
          commitmentId: "power",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 8000n,
          currency: "EUR",
        },
        {
          commitmentId: "gym",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 3000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });

    const housing = result.expenseCategories.find((c) => c.categoryId === "housing");
    expect(housing?.total).toEqual({ minor: 103000n, currency: "EUR" });
    expect(housing?.lines).toHaveLength(2);
    expect(result.expenseTotal).toEqual({ minor: 106000n, currency: "EUR" });
  });

  it("computes remaining, which may be negative, and combinedTotal (FR-031)", () => {
    const result = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [
        commitment({
          id: "salary",
          direction: "income",
          categoryId: "income",
          categoryName: "Gehalt",
        }),
        commitment({ id: "rent", categoryId: "housing", categoryName: "Wohnen" }),
      ],
      amounts: [
        {
          commitmentId: "salary",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 50000n,
          currency: "EUR",
        },
        {
          commitmentId: "rent",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 95000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });

    expect(result.combinedTotal).toEqual({ minor: 95000n, currency: "EUR" });
    expect(result.remaining).toEqual({ minor: -45000n, currency: "EUR" });
  });

  it("gives percentOfIncome as an exact rational, null when income is zero (FR-033)", () => {
    const withIncome = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [
        commitment({
          id: "salary",
          direction: "income",
          categoryId: "income",
          categoryName: "Gehalt",
        }),
        commitment({ id: "rent", categoryId: "housing", categoryName: "Wohnen" }),
      ],
      amounts: [
        {
          commitmentId: "salary",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 200000n,
          currency: "EUR",
        },
        {
          commitmentId: "rent",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 50000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });
    expect(withIncome.expenseCategories[0]?.percentOfIncome).toEqual({
      numerator: 50000n,
      denominator: 200000n,
    });

    const noIncome = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [commitment({ id: "rent", categoryId: "housing", categoryName: "Wohnen" })],
      amounts: [
        {
          commitmentId: "rent",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 50000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });
    expect(noIncome.expenseCategories[0]?.percentOfIncome).toBeNull();
  });

  it("excludes reserve commitments from expenseCategories/expenseTotal and reports them separately (FR-032)", () => {
    const result = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [
        commitment({ id: "rent", categoryId: "housing", categoryName: "Wohnen" }),
        commitment({
          id: "etf",
          name: "ETF-Sparplan",
          kind: "reserve",
          categoryId: "savings",
          categoryName: "Sparen",
        }),
      ],
      amounts: [
        {
          commitmentId: "rent",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 95000n,
          currency: "EUR",
        },
        {
          commitmentId: "etf",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 20000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });

    expect(result.expenseCategories.some((c) => c.categoryId === "savings")).toBe(false);
    expect(result.expenseTotal).toEqual({ minor: 95000n, currency: "EUR" });
    expect(result.reserveCategories[0]?.categoryId).toBe("savings");
    expect(result.reservesTotal).toEqual({ minor: 20000n, currency: "EUR" });
    expect(result.combinedTotal).toEqual({ minor: 115000n, currency: "EUR" });
  });

  it("a category with both an expense and a reserve commitment appears in both lists with the matching subset (FR-032, Story 5 scenario 2)", () => {
    const result = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [
        commitment({ id: "spending", categoryId: "mixed", categoryName: "Gemischt" }),
        commitment({
          id: "saving",
          kind: "reserve",
          categoryId: "mixed",
          categoryName: "Gemischt",
        }),
      ],
      amounts: [
        {
          commitmentId: "spending",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 1000n,
          currency: "EUR",
        },
        {
          commitmentId: "saving",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 2000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });

    const expenseSide = result.expenseCategories.find((c) => c.categoryId === "mixed");
    const reserveSide = result.reserveCategories.find((c) => c.categoryId === "mixed");
    expect(expenseSide?.lines).toHaveLength(1);
    expect(expenseSide?.total).toEqual({ minor: 1000n, currency: "EUR" });
    expect(reserveSide?.lines).toHaveLength(1);
    expect(reserveSide?.total).toEqual({ minor: 2000n, currency: "EUR" });
  });

  it("omits a category with no active commitment in the month, uniformly across months (Story 3 scenario 5)", () => {
    const quarterly = commitment({
      id: "insurance",
      rhythm: "quarterly",
      anchorMonth: parseMonth("2026-01"),
      categoryId: "insurance",
      categoryName: "Versicherung",
    });
    const feb = parseMonth("2026-02");
    const result = aggregateMonth({
      month: feb,
      presentation: "cash",
      currency: "EUR",
      commitments: [quarterly],
      amounts: [
        {
          commitmentId: "insurance",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 30000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });
    expect(result.expenseCategories).toHaveLength(0);
  });

  it("applies an override for its month in place of the amount in force (FR-022/023)", () => {
    const result = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [commitment({ id: "rent", categoryId: "housing", categoryName: "Wohnen" })],
      amounts: [
        {
          commitmentId: "rent",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 95000n,
          currency: "EUR",
        },
      ],
      overrides: [{ commitmentId: "rent", month: JAN_2026, amountMinor: 99000n, currency: "EUR" }],
    });
    expect(result.expenseCategories[0]?.total).toEqual({ minor: 99000n, currency: "EUR" });
  });

  it("a commitment active but not due in the month contributes nothing to the cash view (edge case)", () => {
    const quarterly = commitment({
      id: "insurance",
      rhythm: "quarterly",
      anchorMonth: parseMonth("2026-01"),
      categoryId: "insurance",
      categoryName: "Versicherung",
    });
    const feb = parseMonth("2026-02");
    const result = aggregateMonth({
      month: feb,
      presentation: "cash",
      currency: "EUR",
      commitments: [quarterly],
      amounts: [
        {
          commitmentId: "insurance",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 30000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });
    expect(result.expenseTotal).toEqual({ minor: 0n, currency: "EUR" });
  });

  it("marks a due cash line isDue true", () => {
    const result = aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: [commitment({ id: "rent", categoryId: "housing", categoryName: "Wohnen" })],
      amounts: [
        {
          commitmentId: "rent",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 95000n,
          currency: "EUR",
        },
      ],
      overrides: [],
    });
    expect(result.expenseCategories[0]?.lines[0]?.isDue).toBe(true);
  });

  describe("presentation (T111, User Story 4)", () => {
    const quarterly = commitment({
      id: "insurance",
      name: "Versicherung",
      rhythm: "quarterly",
      anchorMonth: parseMonth("2026-01"),
      categoryId: "insurance",
      categoryName: "Versicherung",
    });
    const quarterlyAmounts = [
      {
        commitmentId: "insurance",
        effectiveMonth: parseMonth("2025-01"),
        amountMinor: 7497n,
        currency: "EUR",
      },
    ];

    it("cash: the full charge appears only in the due month (spec's worked example)", () => {
      const jan = aggregateMonth({
        month: JAN_2026,
        presentation: "cash",
        currency: "EUR",
        commitments: [quarterly],
        amounts: quarterlyAmounts,
        overrides: [],
      });
      expect(jan.expenseTotal).toEqual({ minor: 7497n, currency: "EUR" });

      const feb = aggregateMonth({
        month: parseMonth("2026-02"),
        presentation: "cash",
        currency: "EUR",
        commitments: [quarterly],
        amounts: quarterlyAmounts,
        overrides: [],
      });
      expect(feb.expenseTotal).toEqual({ minor: 0n, currency: "EUR" });
    });

    it("smoothed: one third of the charge appears in every active month, including non-due ones (FR-028a)", () => {
      for (const month of ["2026-01", "2026-02", "2026-03"]) {
        const result = aggregateMonth({
          month: parseMonth(month),
          presentation: "smoothed",
          currency: "EUR",
          commitments: [quarterly],
          amounts: quarterlyAmounts,
          overrides: [],
        });
        expect(result.expenseTotal, month).toEqual({ minor: 2499n, currency: "EUR" });
      }
    });

    it("isDue is true only at the real due month, even in the smoothed view", () => {
      const jan = aggregateMonth({
        month: JAN_2026,
        presentation: "smoothed",
        currency: "EUR",
        commitments: [quarterly],
        amounts: quarterlyAmounts,
        overrides: [],
      });
      expect(jan.expenseCategories[0]?.lines[0]?.isDue).toBe(true);

      const feb = aggregateMonth({
        month: parseMonth("2026-02"),
        presentation: "smoothed",
        currency: "EUR",
        commitments: [quarterly],
        amounts: quarterlyAmounts,
        overrides: [],
      });
      expect(feb.expenseCategories[0]?.lines[0]?.isDue).toBe(false);
    });

    it("a one-off is never smoothed (Story 4 scenario 7): identical in both presentations", () => {
      const oneOff = commitment({
        id: "bonus-payout",
        rhythm: "one_off",
        anchorMonth: JAN_2026,
        categoryId: "oneoff",
        categoryName: "Einmalig",
      });
      const oneOffAmounts = [
        {
          commitmentId: "bonus-payout",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 12000n,
          currency: "EUR",
        },
      ];

      for (const presentation of ["cash", "smoothed"] as const) {
        const jan = aggregateMonth({
          month: JAN_2026,
          presentation,
          currency: "EUR",
          commitments: [oneOff],
          amounts: oneOffAmounts,
          overrides: [],
        });
        expect(jan.expenseTotal, presentation).toEqual({ minor: 12000n, currency: "EUR" });

        const feb = aggregateMonth({
          month: parseMonth("2026-02"),
          presentation,
          currency: "EUR",
          commitments: [oneOff],
          amounts: oneOffAmounts,
          overrides: [],
        });
        expect(feb.expenseTotal, presentation).toEqual({ minor: 0n, currency: "EUR" });
      }
    });

    it("the spec's partially-covered-period example: 240,00 € quarterly anchored January, ending February", () => {
      const endingEarly = commitment({
        id: "short-contract",
        rhythm: "quarterly",
        anchorMonth: JAN_2026,
        endMonth: parseMonth("2026-02"),
        categoryId: "housing",
        categoryName: "Wohnen",
      });
      const amounts = [
        {
          commitmentId: "short-contract",
          effectiveMonth: parseMonth("2025-01"),
          amountMinor: 24000n,
          currency: "EUR",
        },
      ];

      const smoothedJan = aggregateMonth({
        month: JAN_2026,
        presentation: "smoothed",
        currency: "EUR",
        commitments: [endingEarly],
        amounts,
        overrides: [],
      });
      expect(smoothedJan.expenseTotal).toEqual({ minor: 8000n, currency: "EUR" });

      const smoothedFeb = aggregateMonth({
        month: parseMonth("2026-02"),
        presentation: "smoothed",
        currency: "EUR",
        commitments: [endingEarly],
        amounts,
        overrides: [],
      });
      expect(smoothedFeb.expenseTotal).toEqual({ minor: 8000n, currency: "EUR" });

      // March: inactive (the contract ended in February), omitted entirely —
      // the smoothed total for this period (16000) is therefore less than
      // the charge (24000), per FR-028b.
      const smoothedMar = aggregateMonth({
        month: parseMonth("2026-03"),
        presentation: "smoothed",
        currency: "EUR",
        commitments: [endingEarly],
        amounts,
        overrides: [],
      });
      expect(smoothedMar.expenseTotal).toEqual({ minor: 0n, currency: "EUR" });

      // The cash view still shows the full 240,00 € in January.
      const cashJan = aggregateMonth({
        month: JAN_2026,
        presentation: "cash",
        currency: "EUR",
        commitments: [endingEarly],
        amounts,
        overrides: [],
      });
      expect(cashJan.expenseTotal).toEqual({ minor: 24000n, currency: "EUR" });
    });

    it("a commitment starting part-way through a period still gets a smoothed share, using its own start month's amount (edge case)", () => {
      // The commitment starts in February, inside a Jan-Mar quarterly
      // period anchored to January — there is no amount history before
      // February, so the period's "due amount" resolves at the start month.
      const startsLate = commitment({
        id: "late-start",
        rhythm: "quarterly",
        anchorMonth: JAN_2026,
        startMonth: parseMonth("2026-02"),
        categoryId: "housing",
        categoryName: "Wohnen",
      });
      const amounts = [
        {
          commitmentId: "late-start",
          effectiveMonth: parseMonth("2026-02"),
          amountMinor: 9000n,
          currency: "EUR",
        },
      ];

      const cashJan = aggregateMonth({
        month: JAN_2026,
        presentation: "cash",
        currency: "EUR",
        commitments: [startsLate],
        amounts,
        overrides: [],
      });
      // Inactive in January: nothing in the cash view for that period at all.
      expect(cashJan.expenseTotal).toEqual({ minor: 0n, currency: "EUR" });

      const smoothedFeb = aggregateMonth({
        month: parseMonth("2026-02"),
        presentation: "smoothed",
        currency: "EUR",
        commitments: [startsLate],
        amounts,
        overrides: [],
      });
      expect(smoothedFeb.expenseTotal).toEqual({ minor: 3000n, currency: "EUR" });
    });
  });
});

describe("aggregateMonth with a single amount and a rhythm that is not monthly (feature 011)", () => {
  const ID = "insurance";
  const PERIODS = { quarterly: 3, half_yearly: 6, yearly: 12 } as const;

  /** The expense total of each of `count` months from January 2026 on, in cents. */
  function totals(
    count: number,
    options: {
      presentation?: "cash" | "smoothed";
      commitment?: Partial<AggregateCommitment>;
      amounts?: readonly (readonly [month: string, minor: bigint])[];
      overrides: readonly (readonly [month: string, minor: bigint])[];
    },
  ): bigint[] {
    const amounts = options.amounts ?? [["2025-01", 30000n]];
    return Array.from(
      { length: count },
      (_, index) =>
        aggregateMonth({
          month: JAN_2026 + index,
          presentation: options.presentation ?? "smoothed",
          currency: "EUR",
          commitments: [
            commitment({
              id: ID,
              rhythm: "quarterly",
              anchorMonth: JAN_2026,
              ...options.commitment,
            }),
          ],
          amounts: amounts.map(([month, amountMinor]) => ({
            commitmentId: ID,
            effectiveMonth: parseMonth(month),
            amountMinor,
            currency: "EUR",
          })),
          overrides: options.overrides.map(([month, amountMinor]) => ({
            commitmentId: ID,
            month: parseMonth(month),
            amountMinor,
            currency: "EUR",
          })),
        }).expenseTotal.minor,
    );
  }

  it.each(["quarterly", "half_yearly", "yearly"] as const)(
    "the shares of a complete period add up to the charge in the cash view: %s (FR-002, SC-001)",
    (rhythm) => {
      const larger = [66_03n, 100_00n, 999_99n, 1_234_567n];
      const generated = Array.from({ length: 400 }, (_, index) => BigInt(index));
      for (const minor of [...generated, ...larger]) {
        const options = {
          commitment: { rhythm },
          overrides: [["2026-01", minor]] as const,
        };
        const sum = (list: bigint[]) => list.reduce((total, share) => total + share, 0n);
        const smoothed = sum(totals(PERIODS[rhythm], options));
        const cash = sum(totals(PERIODS[rhythm], { ...options, presentation: "cash" }));
        expect(smoothed, `amount=${String(minor)}`).toBe(minor);
        expect(cash, `amount=${String(minor)}`).toBe(minor);
      }
    },
  );

  it("keeps the unchanged share when the contract ends within the period (edge case)", () => {
    expect(
      totals(3, {
        commitment: { endMonth: parseMonth("2026-02") },
        overrides: [["2026-01", 60000n]],
      }),
    ).toEqual([20000n, 20000n, 0n]);
  });

  it("uses each of two single amounts only in its own period (edge case)", () => {
    expect(
      totals(7, {
        overrides: [
          ["2026-01", 60000n],
          ["2026-04", 90000n],
        ],
      }),
    ).toEqual([20000n, 20000n, 20000n, 30000n, 30000n, 30000n, 10000n]);
  });

  it("wins for the whole period when the normal amount changes within it (edge case)", () => {
    expect(
      totals(4, {
        amounts: [
          ["2025-01", 30000n],
          ["2026-02", 45000n],
        ],
        overrides: [["2026-01", 60000n]],
      }),
    ).toEqual([20000n, 20000n, 20000n, 15000n]);
  });

  it("ignores one in the start month if nothing is due in that month, in both views (FR-004)", () => {
    const options = {
      commitment: { startMonth: JAN_2026, anchorMonth: parseMonth("2026-03") },
      overrides: [["2026-01", 60000n]] as const,
    };
    expect(totals(3, options)).toEqual([10000n, 10000n, 10000n]);
    expect(totals(3, { ...options, presentation: "cash" })).toEqual([0n, 0n, 30000n]);
  });
});

describe("the order of aggregateMonth (feature 010, FR-012)", () => {
  type Part = [
    id: string,
    name: string,
    minor: bigint,
    category: string,
    kind?: "reserve" | "income",
  ];

  function month(parts: readonly Part[]) {
    return aggregateMonth({
      month: JAN_2026,
      presentation: "cash",
      currency: "EUR",
      commitments: parts.map(([id, name, , category, kind]) =>
        commitment({
          id,
          name,
          direction: kind === "income" ? "income" : "expense",
          kind: kind === "reserve" ? "reserve" : "expense",
          categoryId: category,
          categoryName: category.split("#")[0] ?? "",
        }),
      ),
      amounts: parts.map(([commitmentId, , amountMinor]) => ({
        commitmentId,
        effectiveMonth: parseMonth("2025-01"),
        amountMinor,
        currency: "EUR",
      })),
      overrides: [],
    });
  }

  /** The same parts forwards, backwards and starting in the middle. */
  function inEveryOrder(parts: readonly Part[]) {
    const middle = Math.floor(parts.length / 2);
    return [parts, [...parts].reverse(), [...parts.slice(middle), ...parts.slice(0, middle)]].map(
      month,
    );
  }

  it("puts the largest category first, for expenses and for reserves", () => {
    for (const result of inEveryOrder([
      ["a", "Strom", 8000n, "Wohnen"],
      ["b", "Fitness", 9000n, "Freizeit"],
      ["c", "Miete", 90000n, "Wohnen"],
      ["d", "Urlaub", 5000n, "Reisen", "reserve"],
      ["e", "Notgroschen", 20000n, "Sparen", "reserve"],
    ])) {
      expect(result.expenseCategories.map((c) => c.name)).toEqual(["Wohnen", "Freizeit"]);
      expect(result.reserveCategories.map((c) => c.name)).toEqual(["Sparen", "Reisen"]);
    }
  });

  it("puts the largest line of a category and the largest income first", () => {
    for (const result of inEveryOrder([
      ["a", "Strom", 8000n, "Wohnen"],
      ["b", "Miete", 90000n, "Wohnen"],
      ["c", "Internet", 4000n, "Wohnen"],
      ["d", "Depot", 100n, "Sparen", "reserve"],
      ["e", "Notgroschen", 20000n, "Sparen", "reserve"],
      ["f", "Nebentätigkeit", 40000n, "Gehalt", "income"],
      ["g", "Festgehalt", 300000n, "Gehalt", "income"],
    ])) {
      expect(result.expenseCategories[0]?.lines.map((l) => l.name)).toEqual([
        "Miete",
        "Strom",
        "Internet",
      ]);
      expect(result.reserveCategories[0]?.lines.map((l) => l.name)).toEqual([
        "Notgroschen",
        "Depot",
      ]);
      expect(result.income.lines.map((l) => l.name)).toEqual(["Festgehalt", "Nebentätigkeit"]);
    }
  });

  it("orders equal amounts by their German name", () => {
    const names = ["Äpfel", "Birnen", "Öl", "Zucker"];
    for (const result of inEveryOrder([
      ["a", "Zucker", 500n, "Zucker"],
      ["b", "Äpfel", 500n, "Äpfel"],
      ["c", "Öl", 500n, "Öl"],
      ["d", "Birnen", 500n, "Birnen"],
    ])) {
      expect(result.expenseCategories.map((c) => c.name)).toEqual(names);
    }
    for (const kind of ["reserve", "income"] as const) {
      for (const result of inEveryOrder([
        ["a", "Zucker", 500n, "Alles", kind],
        ["b", "Äpfel", 500n, "Alles", kind],
        ["c", "Öl", 500n, "Alles", kind],
        ["d", "Birnen", 500n, "Alles", kind],
      ])) {
        const lines =
          kind === "income" ? result.income.lines : (result.reserveCategories[0]?.lines ?? []);
        expect(lines.map((l) => l.name)).toEqual(names);
      }
    }
  });

  it("orders the same amount and name by id", () => {
    for (const result of inEveryOrder([
      ["c", "Miete", 500n, "Wohnen#2"],
      ["a", "Miete", 500n, "Wohnen#1"],
      ["b", "Miete", 500n, "Wohnen#1"],
      ["d", "Miete", 500n, "Wohnen#2"],
      ["f", "Gehalt", 500n, "Gehalt", "income"],
      ["e", "Gehalt", 500n, "Gehalt", "income"],
    ])) {
      expect(result.expenseCategories.map((c) => c.categoryId)).toEqual(["Wohnen#1", "Wohnen#2"]);
      expect(result.expenseCategories.flatMap((c) => c.lines.map((l) => l.commitmentId))).toEqual([
        "a",
        "b",
        "c",
        "d",
      ]);
      expect(result.income.lines.map((l) => l.commitmentId)).toEqual(["e", "f"]);
    }
  });

  it("compares amounts beyond what a number holds exactly", () => {
    for (const result of inEveryOrder([
      ["a", "Alt", 9007199254740992n, "Wohnen"],
      ["b", "Neu", 9007199254740993n, "Wohnen"],
    ])) {
      expect(result.expenseCategories[0]?.lines.map((l) => l.name)).toEqual(["Neu", "Alt"]);
    }
  });

  it("changes no amount", () => {
    const [first, ...others] = inEveryOrder([
      ["a", "Miete", 90000n, "Wohnen"],
      ["b", "Strom", 8000n, "Wohnen"],
      ["c", "Notgroschen", 20000n, "Sparen", "reserve"],
      ["d", "Gehalt", 300000n, "Gehalt", "income"],
    ]);
    expect(first?.expenseTotal.minor).toBe(98000n);
    expect(first?.reservesTotal.minor).toBe(20000n);
    expect(first?.income.total.minor).toBe(300000n);
    expect(first?.remaining.minor).toBe(182000n);
    for (const other of others) expect(other).toEqual(first);
  });
});
