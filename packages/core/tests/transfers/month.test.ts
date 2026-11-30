import { describe, expect, it } from "vitest";
import { type TransferInput, transfersForMonth } from "../../src/transfers/month.js";

// January 2026: year * 12 + (month - 1) = 2026 * 12 + 0 = 24312
const JAN_2026 = 2026 * 12 + 0;
const FEB_2026 = 2026 * 12 + 1;
const APR_2026 = 2026 * 12 + 3;
const EUR = "EUR";

function base(overrides: Partial<TransferInput> = {}): TransferInput {
  return {
    month: JAN_2026,
    currency: EUR,
    commitments: [],
    amounts: [],
    overrides: [],
    ...overrides,
  };
}


function commitment(
  id: string,
  transferAccountId: string,
  sharePercent = 100,
  extra: { startMonth?: number; endMonth?: number; rhythm?: string; anchorMonth?: number | null } = {},
) {
  return {
    id,
    name: `Commitment ${id}`,
    sourceAccountId: "src",
    sourceAccountName: "Girokonto",
    transferAccountId,
    transferAccountName: "Sparkasse",
    sharePercent,
    rhythm: (extra.rhythm ?? "monthly") as "monthly" | "quarterly" | "half_yearly" | "yearly" | "one_off",
    anchorMonth: extra.anchorMonth !== undefined ? extra.anchorMonth : null,
    startMonth: extra.startMonth ?? JAN_2026,
    endMonth: extra.endMonth ?? null,
  };
}

function amount(commitmentId: string, amountMinor: bigint, month = JAN_2026) {
  return { commitmentId, effectiveMonth: month, amountMinor, currency: EUR };
}

describe("transfersForMonth", () => {
  it("returns empty destinations when there are no commitments", () => {
    expect(transfersForMonth(base()).destinations).toHaveLength(0);
  });

  it("returns empty destinations when no commitment is active and due", () => {
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest", 100, { startMonth: FEB_2026 })],
        amounts: [amount("c1", 95000n, FEB_2026)],
      }),
    );
    expect(result.destinations).toHaveLength(0);
  });

  it("includes a due, active commitment and applies 100% share unchanged", () => {
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest")],
        amounts: [amount("c1", 95000n)],
      }),
    );
    expect(result.destinations).toHaveLength(1);
    const line = result.destinations[0]!.lines[0]!;
    expect(line.fullAmount.minor).toBe(95000n);
    expect(line.amount.minor).toBe(95000n);
  });

  it("story 6 scenario 6: 40,01 € at 50% share → 20,01 € (half-up)", () => {
    // 4001 minor units at 50%: exact = 2000.5, half-up = 2001
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest", 50)],
        amounts: [amount("c1", 4001n)],
      }),
    );
    const line = result.destinations[0]!.lines[0]!;
    expect(line.fullAmount.minor).toBe(4001n);
    expect(line.sharePercent).toBe(50);
    expect(line.amount.minor).toBe(2001n);
    expect(result.destinations[0]!.total.minor).toBe(2001n);
  });

  it("sharePercent = 0 appears in the destination with amount zero (edge case)", () => {
    // A sharePercent=0 commitment still appears in the transfer list —
    // it contributes 0 to the total but the line is displayed (spec edge case).
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest", 0)],
        amounts: [amount("c1", 10000n)],
      }),
    );
    expect(result.destinations).toHaveLength(1);
    const line = result.destinations[0]!.lines[0]!;
    expect(line.amount.minor).toBe(0n);
    expect(line.fullAmount.minor).toBe(10000n);
    expect(result.destinations[0]!.total.minor).toBe(0n);
  });

  it("two commitments to the same destination are grouped into one (FR-036)", () => {
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest"), commitment("c2", "dest")],
        amounts: [amount("c1", 95000n), amount("c2", 15000n)],
      }),
    );
    expect(result.destinations).toHaveLength(1);
    expect(result.destinations[0]!.lines).toHaveLength(2);
    expect(result.destinations[0]!.total.minor).toBe(110000n);
  });

  it("three commitments → two destinations (story 6 independent test)", () => {
    const c = [
      { ...commitment("c1", "dest-1"), name: "A" },
      { ...commitment("c2", "dest-1"), name: "B" },
      { ...commitment("c3", "dest-2"), name: "C" },
    ];
    c[1]!.transferAccountName = "Sparkasse";
    const result = transfersForMonth(
      base({
        commitments: c,
        amounts: [
          amount("c1", 10000n),
          amount("c2", 20000n),
          amount("c3", 30000n),
        ],
      }),
    );
    expect(result.destinations).toHaveLength(2);
    const d1 = result.destinations.find((d) => d.accountId === "dest-1")!;
    const d2 = result.destinations.find((d) => d.accountId === "dest-2")!;
    expect(d1.lines).toHaveLength(2);
    expect(d1.total.minor).toBe(30000n);
    expect(d2.lines).toHaveLength(1);
    expect(d2.total.minor).toBe(30000n);
  });

  it("inactive commitment (before start month) is excluded", () => {
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest", 100, { startMonth: FEB_2026 })],
        amounts: [amount("c1", 10000n, FEB_2026)],
      }),
    );
    expect(result.destinations).toHaveLength(0);
  });

  it("inactive commitment (after end month) is excluded", () => {
    const result = transfersForMonth(
      base({
        month: FEB_2026,
        commitments: [commitment("c1", "dest", 100, { startMonth: JAN_2026, endMonth: JAN_2026 })],
        amounts: [amount("c1", 10000n, JAN_2026)],
      }),
    );
    expect(result.destinations).toHaveLength(0);
  });

  it("non-monthly commitment not due in the month is excluded (cash view, OQ-2)", () => {
    // Quarterly anchored to February 2026 — due months are Feb, May, Aug, Nov.
    // January 2026 is not a due month: (JAN - FEB) mod 3 = -1 mod 3 = 2 ≠ 0.
    const result = transfersForMonth(
      base({
        month: JAN_2026,
        commitments: [
          commitment("c1", "dest", 100, {
            rhythm: "quarterly",
            anchorMonth: FEB_2026,
            startMonth: JAN_2026 - 12,
          }),
        ],
        amounts: [amount("c1", 30000n, JAN_2026 - 12)],
      }),
    );
    expect(result.destinations).toHaveLength(0);
  });

  it("non-monthly commitment due in the month IS included (cash view)", () => {
    // Quarterly anchored to January — January is a due month
    const result = transfersForMonth(
      base({
        month: JAN_2026,
        commitments: [
          commitment("c1", "dest", 100, {
            rhythm: "quarterly",
            anchorMonth: JAN_2026,
          }),
        ],
        amounts: [amount("c1", 30000n)],
      }),
    );
    expect(result.destinations).toHaveLength(1);
    expect(result.destinations[0]!.lines[0]!.fullAmount.minor).toBe(30000n);
  });

  it("an override replaces the full amount used in the line", () => {
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest")],
        amounts: [amount("c1", 95000n)],
        overrides: [{ commitmentId: "c1", month: JAN_2026, amountMinor: 97500n, currency: EUR }],
      }),
    );
    expect(result.destinations[0]!.lines[0]!.fullAmount.minor).toBe(97500n);
    expect(result.destinations[0]!.lines[0]!.amount.minor).toBe(97500n);
  });

  it("carries sourceAccountId and sourceAccountName on each line", () => {
    const result = transfersForMonth(
      base({
        commitments: [commitment("c1", "dest")],
        amounts: [amount("c1", 10000n)],
      }),
    );
    const line = result.destinations[0]!.lines[0]!;
    expect(line.sourceAccountId).toBe("src");
    expect(line.sourceAccountName).toBe("Girokonto");
  });

  it("propagates month and currency to the result", () => {
    const result = transfersForMonth(base({ month: FEB_2026, currency: "EUR" }));
    expect(result.month).toBe(FEB_2026);
    expect(result.currency).toBe("EUR");
  });
});
