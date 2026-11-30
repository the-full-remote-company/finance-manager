import { describe, expect, it } from "vitest";
import { type TransferInput, transfersForMonth } from "../../src/transfers/month.js";

const JAN_2026 = 2026 * 12 + 0;
const EUR = "EUR";

function makeInput(
  lines: Array<{ amountMinor: bigint; sharePercent: number }>,
): TransferInput {
  return {
    month: JAN_2026,
    currency: EUR,
    commitments: lines.map((l, i) => ({
      id: `c${String(i)}`,
      name: `C${String(i)}`,
      sourceAccountId: "src",
      sourceAccountName: "Giro",
      transferAccountId: "dest",
      transferAccountName: "Depot",
      sharePercent: l.sharePercent,
      rhythm: "monthly" as const,
      anchorMonth: null,
      startMonth: JAN_2026,
      endMonth: null,
    })),
    amounts: lines.map((l, i) => ({
      commitmentId: `c${String(i)}`,
      effectiveMonth: JAN_2026,
      amountMinor: l.amountMinor,
      currency: EUR,
    })),
    overrides: [],
  };
}

describe("FR-039b: destination total equals sum of rounded line amounts", () => {
  it("holds for a single line at 100%", () => {
    const result = transfersForMonth(makeInput([{ amountMinor: 95000n, sharePercent: 100 }]));
    const dest = result.destinations[0]!;
    const sumOfLines = dest.lines.reduce((acc, l) => acc + l.amount.minor, 0n);
    expect(dest.total.minor).toBe(sumOfLines);
    expect(dest.total.minor).toBe(95000n);
  });

  it("holds when lines sum cleanly to no rounding discrepancy", () => {
    const result = transfersForMonth(
      makeInput([
        { amountMinor: 50000n, sharePercent: 100 },
        { amountMinor: 70000n, sharePercent: 100 },
      ]),
    );
    const dest = result.destinations[0]!;
    const sumOfLines = dest.lines.reduce((acc, l) => acc + l.amount.minor, 0n);
    expect(dest.total.minor).toBe(sumOfLines);
    expect(dest.total.minor).toBe(120000n);
  });

  it("holds when multiple lines round up independently (may exceed exact total)", () => {
    // 4001 at 50% → half-up = 2001 (exact = 2000.5, rounds up by 0.5).
    // Three such lines: each yields 2001, sum = 6003.
    // The exact mathematical total is 3 × 4001 × 50% = 6001.5, so the
    // displayed total (6003) exceeds the exact total by 1.5 minor units.
    // FR-039b demands total === sum of lines, not total === exact math.
    // The spec accepts this because every displayed line must be transferable.
    const result = transfersForMonth(
      makeInput([
        { amountMinor: 4001n, sharePercent: 50 },
        { amountMinor: 4001n, sharePercent: 50 },
        { amountMinor: 4001n, sharePercent: 50 },
      ]),
    );
    const dest = result.destinations[0]!;
    const sumOfLines = dest.lines.reduce((acc, l) => acc + l.amount.minor, 0n);
    expect(dest.total.minor).toBe(sumOfLines);
    expect(dest.total.minor).toBe(6003n); // 3 × 2001
  });

  it("FR-039b (property): total === sum(lines[].amount) for all valid inputs, ≥1000 combinations", () => {
    // Deterministic generator — same seed on every run, so a CI failure is a
    // real failure, not a flake (same approach as packages/core/tests/money/allocate.test.ts).
    let seed = 0x9e3779b9;
    const next = (bound: number): number => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return Math.abs(seed % bound);
    };

    let checked = 0;
    for (let run = 0; run < 1000; run += 1) {
      const lineCount = next(10) + 1; // 1–10 lines
      const lines = Array.from({ length: lineCount }, () => ({
        amountMinor: BigInt(next(10_000_000)),
        sharePercent: next(101), // 0–100
      }));

      const result = transfersForMonth(makeInput(lines));
      const dest = result.destinations[0];
      if (!dest) continue; // all inactive (shouldn't happen with startMonth = JAN_2026)

      const sumOfLines = dest.lines.reduce((acc, l) => acc + l.amount.minor, 0n);
      expect(dest.total.minor, `run ${String(run)}`).toBe(sumOfLines);
      checked += 1;
    }

    expect(checked).toBeGreaterThanOrEqual(1000);
  });
});
