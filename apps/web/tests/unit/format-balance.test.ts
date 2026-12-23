import { describe, expect, it } from "vitest";
import { formatBalance, isShortfall } from "../../lib/format-balance.js";

/**
 * Feature 006, FR-006: the card for the remaining amount
 * (specs/006-repair-main/contracts/month-display.md).
 */
describe("the remaining amount (feature 006)", () => {
  it.each([
    { minor: "90000", text: "900,00 €", shortfall: false },
    { minor: "0", text: "0,00 €", shortfall: false },
    { minor: "-1", text: "-0,01 €", shortfall: true },
    { minor: "-90000", text: "-900,00 €", shortfall: true },
  ])("$minor cents read $text", ({ minor, text, shortfall }) => {
    // The formatter puts a no-break space before the currency.
    expect(formatBalance(minor, "EUR").replace(/\s/g, " ")).toBe(text);
    expect(isShortfall(minor)).toBe(shortfall);
  });
});
