import { describe, expect, it } from "vitest";
import { amountInForce } from "../../src/amounts/in-force.js";

// January 2026 = 2026 * 12 + 0 = 24312
const JAN = 2026 * 12 + 0;
const FEB = 2026 * 12 + 1;
const MAR = 2026 * 12 + 2;
const APR = 2026 * 12 + 3;
const JUN = 2026 * 12 + 5;

function a(effectiveMonth: number, minor: bigint) {
  return { effectiveMonth, minor };
}

describe("amountInForce (T132)", () => {
  it("returns null when the amounts list is empty", () => {
    expect(amountInForce([], JAN)).toBeNull();
  });

  it("returns null when every amount is in the future relative to the queried month", () => {
    expect(amountInForce([a(APR, 100n)], JAN)).toBeNull();
  });

  it("returns the amount when it is exactly at the queried month", () => {
    const result = amountInForce([a(JAN, 100n)], JAN);
    expect(result?.minor).toBe(100n);
  });

  it("returns an amount in the past relative to the queried month", () => {
    const result = amountInForce([a(JAN, 100n)], MAR);
    expect(result?.effectiveMonth).toBe(JAN);
    expect(result?.minor).toBe(100n);
  });

  it("returns the greatest effective month at or before the queried month (FR-021)", () => {
    // Two amounts: Jan (100) and Mar (120). Query for Apr → Mar wins.
    const result = amountInForce([a(JAN, 100n), a(MAR, 120n)], APR);
    expect(result?.effectiveMonth).toBe(MAR);
    expect(result?.minor).toBe(120n);
  });

  it("returns Jan when querying Feb — Mar is not yet in force", () => {
    const result = amountInForce([a(JAN, 100n), a(MAR, 120n)], FEB);
    expect(result?.effectiveMonth).toBe(JAN);
    expect(result?.minor).toBe(100n);
  });

  it("matches exactly on the boundary (effectiveMonth === queriedMonth)", () => {
    const result = amountInForce([a(JAN, 100n), a(APR, 200n)], APR);
    expect(result?.effectiveMonth).toBe(APR);
    expect(result?.minor).toBe(200n);
  });

  it("FR-026b: selecting on the DUE month rather than the displayed month keeps smoothing consistent", () => {
    // A quarterly commitment anchored to January — due in Jan, Apr, Jul, Oct.
    // Amount in force for the Jan period: 90 €.
    // Amount in force for the Apr period: 120 €.
    //
    // The smoothed-view logic queries amountInForce at the period's START (the
    // due month), not at each displayed month. For the Feb display month (which
    // falls inside the Jan period, period start = Jan):
    //   amountInForce(amounts, Jan) = 90 € — consistent across all months in
    //   the period: Jan, Feb, Mar all share the same 90 € charge, then divide.
    //
    // If an amount change lands mid-period (amounts2 below: Feb = 100 €), using
    // the displayed month would give 90 € for Jan, 100 € for Feb/Mar, producing
    // an inconsistent split within one charge period. Using the DUE month (Jan)
    // gives 90 € for all of Jan/Feb/Mar consistently: one charge, one amount.
    const amounts = [a(JAN, 90_00n), a(APR, 120_00n)];
    expect(amountInForce(amounts, JAN)?.minor).toBe(90_00n);
    expect(amountInForce(amounts, APR)?.minor).toBe(120_00n);

    const amounts2 = [a(JAN, 90_00n), a(FEB, 100_00n), a(APR, 120_00n)];
    // Period Jan: due month = Jan → 90 € (not 100 €, which is at Feb)
    expect(amountInForce(amounts2, JAN)?.minor).toBe(90_00n);
    // Period Apr: due month = Apr → 120 €
    expect(amountInForce(amounts2, APR)?.minor).toBe(120_00n);
  });

  it("works with extra properties on amount objects (generic T extends EffectiveDatedAmount)", () => {
    const amounts = [
      { effectiveMonth: JAN, minor: 100n, currency: "EUR", id: "id-1" },
      { effectiveMonth: APR, minor: 200n, currency: "EUR", id: "id-2" },
    ];
    const result = amountInForce(amounts, JUN);
    expect(result?.id).toBe("id-2");
    expect(result?.minor).toBe(200n);
  });
});
