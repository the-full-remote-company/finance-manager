import { describe, expect, it } from "vitest";
import {
  amountText,
  MAX_AMOUNT_MINOR,
  nextAmountText,
  readAmountText,
  type AmountTextProblem,
} from "../../src/money/amount-text.js";

/**
 * Feature 005, specs/005-exact-amount-entry/contracts/amount-text.md.
 *
 * The defect these tests exist for: `3.000,00` was stored as 3,00 €. Every
 * table below states the figure that is meant, in cents.
 */

const NBSP = "\u00a0";
const NARROW_NBSP = "\u202f";
const THIN_SPACE = "\u2009";

/** Types a text key by key into an empty field. */
function typed(keys: string): string {
  return Array.from(keys).reduce((field, key) => nextAmountText(field, field + key), "");
}

/** Puts a text into an empty field all at once. */
function pasted(text: string): string {
  return nextAmountText("", text);
}

function read(text: string): bigint | AmountTextProblem {
  const result = readAmountText(text);
  return result.ok ? result.minor : result.problem;
}

/** Amounts from zero to the limit: close together at first, then further apart. */
function sampleAmounts(): bigint[] {
  const amounts: bigint[] = [];
  for (let minor = 0n; minor <= MAX_AMOUNT_MINOR; minor += minor / 200n + 7n) amounts.push(minor);
  return [...amounts, MAX_AMOUNT_MINOR];
}

/** The figure as `packages/ui`'s Amount displays it, without its sign. */
const displayed = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

describe("readAmountText", () => {
  it.each<[string, bigint]>([
    ["3000", 300_000n],
    ["0", 0n],
    ["0,00", 0n],
    ["007", 700n],
    ["12,5", 1_250n],
    ["12,05", 1_205n],
    ["3000,00", 300_000n],
    ["12.50", 1_250n],
    ["12.5", 1_250n],
    ["3.000", 300_000n],
    ["3.000,00", 300_000n],
    ["3.000,5", 300_050n],
    ["3.456,78", 345_678n],
    ["1.234.567,89", 123_456_789n],
    ["3 000", 300_000n],
    ["3 000,00", 300_000n],
    ["1 000,00", 100_000n],
    ["999.999.999,99", 99_999_999_999n],
  ])("reads %j as %s cents", (text, minor) => {
    expect(read(text)).toBe(minor);
  });

  it.each<[string, bigint]>([
    [" 3.000,00 € ", 300_000n],
    ["€ 50", 5_000n],
    ["€50", 5_000n],
    ["50€", 5_000n],
    [`3.000,00${NBSP}€`, 300_000n],
    [`3${NBSP}000,00${NBSP}€`, 300_000n],
    [`3${NARROW_NBSP}000,00${NARROW_NBSP}€`, 300_000n],
    [`1${THIN_SPACE}234${THIN_SPACE}567,89`, 123_456_789n],
    [`${NBSP}12,50${NBSP}`, 1_250n],
  ])("ignores the euro sign and spaces around %j", (text, minor) => {
    expect(read(text)).toBe(minor);
  });

  it.each<[AmountTextProblem, string[]]>([
    ["missing", ["", "   ", NBSP, "€", " € "]],
    [
      "negative",
      ["-50", "-950,00 €", `-950,00${NBSP}€`, "\u221250", "\u201350", "- 50", "-€50", "€ -50"],
    ],
    ["tooLarge", ["1.000.000.000", "1000000000", "1000000000,00", "99999999999999999999999"]],
    ["tooManyDecimals", ["12,345", "3,000", "3,00000", "1.234,567", "0,001"]],
    [
      "unreadable",
      [
        ",50",
        "3,",
        ".50",
        "3.",
        ",",
        "-",
        "-abc",
        "12abc",
        "abc",
        "1e5",
        "+50",
        "50-",
        "0x10",
        "0.500",
        "1.23.456",
        "12.3456",
        "1234.567",
        "3,000.00",
        "1,2,3",
        "1 000.50",
        "1.000 000",
        "1 2",
        "3  000",
        "1'000,00",
        "€ 50 €",
        "50 EUR",
        "٣٠٠٠",
        "Infinity",
        "NaN",
      ],
    ],
  ])("refuses as %s", (problem, texts) => {
    for (const text of texts) expect(read(text), JSON.stringify(text)).toBe(problem);
  });

  it("accepts the limit and refuses one cent more", () => {
    expect(MAX_AMOUNT_MINOR).toBe(99_999_999_999n);
    expect(read("999999999,99")).toBe(MAX_AMOUNT_MINOR);
    expect(read("1000000000,00")).toBe("tooLarge");
  });
});

describe("nextAmountText: typing", () => {
  it.each<[string, string, bigint | AmountTextProblem]>([
    ["3000", "3000", 300_000n],
    ["3000,00", "3000,00", 300_000n],
    ["12,5", "12,5", 1_250n],
    ["12.50", "12,50", 1_250n],
    ["3456.78", "3456,78", 345_678n],
    ["3 000,00", "3 000,00", 300_000n],
    ["3.00", "3,00", 300n],
    ["3.000", "3,000", "tooManyDecimals"],
    ["3.000,00", "3,00000", "tooManyDecimals"],
    ["12,345", "12,345", "tooManyDecimals"],
    ["1,2,5", "1,25", 125n],
    ["1.2.5", "1,25", 125n],
    ["12abc", "12abc", "unreadable"],
    [",50", ",50", "unreadable"],
    ["3,", "3,", "unreadable"],
    ["-50", "-50", "negative"],
  ])("keys %j show %j", (keys, field, result) => {
    expect(typed(keys)).toBe(field);
    expect(read(typed(keys))).toBe(result);
  });

  it("puts the comma where the point was typed, in the middle of a figure", () => {
    expect(nextAmountText("1250", "12.50")).toBe("12,50");
  });

  it("keeps the field as it was when a second separator is typed in the middle", () => {
    expect(nextAmountText("12,50", "1.2,50")).toBe("12,50");
    expect(nextAmountText("12,50", "12,,50")).toBe("12,50");
  });

  it("lets a separator replace a selection that contained the old one", () => {
    expect(nextAmountText("12,50", "12.")).toBe("12,");
    expect(nextAmountText("12,50", ".0")).toBe(",0");
  });

  it("never changes the text when something is deleted", () => {
    expect(nextAmountText("3000,00", "3000,0")).toBe("3000,0");
    expect(nextAmountText("3000,00", "300,00")).toBe("300,00");
    expect(nextAmountText("3000,00", "")).toBe("");
    expect(nextAmountText("1.23.456", "1.23.45")).toBe("1.23.45");
  });

  it("returns the same text when nothing changed", () => {
    expect(nextAmountText("12,50", "12,50")).toBe("12,50");
  });
});

describe("nextAmountText: text that arrives all at once", () => {
  it.each<[string, string, bigint]>([
    ["3000", "3000,00", 300_000n],
    ["3.000", "3000,00", 300_000n],
    ["3.000,00", "3000,00", 300_000n],
    [` 3.000,00${NBSP}€ `, "3000,00", 300_000n],
    ["€ 50", "50,00", 5_000n],
    ["12.50", "12,50", 1_250n],
    ["12,5", "12,50", 1_250n],
    ["3 000,00", "3000,00", 300_000n],
    ["1.234.567,89", "1234567,89", 123_456_789n],
    ["999.999.999,99", "999999999,99", 99_999_999_999n],
  ])("%j shows %j", (text, field, minor) => {
    expect(pasted(text)).toBe(field);
    expect(read(pasted(text))).toBe(minor);
  });

  it.each([
    "12,345",
    "3,000",
    "3,000.00",
    "0.500",
    "1.23.456",
    "12.3456",
    "12abc",
    "-950,00 €",
    "1.000.000.000",
  ])("leaves %j visible, because it cannot be read", (text) => {
    expect(pasted(text)).toBe(text);
  });

  it("replaces what was selected", () => {
    expect(nextAmountText("80,00", "3.456,78")).toBe("3456,78");
  });
});

describe("amountText", () => {
  it.each<[bigint, string]>([
    [0n, "0,00"],
    [5n, "0,05"],
    [1_250n, "12,50"],
    [300_000n, "3000,00"],
    [MAX_AMOUNT_MINOR, "999999999,99"],
  ])("shows %s cents as %j", (minor, text) => {
    expect(amountText(minor)).toBe(text);
  });

  it("refuses a negative amount without naming it", () => {
    expect(() => amountText(-95_000n)).toThrow(RangeError);
    expect(() => amountText(-95_000n)).not.toThrow(/950/);
  });
});

describe("SC-003: every amount the app shows can be entered again", () => {
  const amounts = sampleAmounts();

  it("covers at least 1,000 different amounts", () => {
    expect(new Set(amounts).size).toBeGreaterThanOrEqual(1_000);
  });

  it("pasted as displayed, without the sign", () => {
    for (const minor of amounts) {
      const shown = displayed.format(Number(minor) / 100);
      expect(read(shown), shown).toBe(minor);
      expect(read(pasted(shown)), shown).toBe(minor);
    }
  });

  it("typed key by key without thousands separators", () => {
    for (const minor of amounts) {
      const keys = displayed.format(Number(minor) / 100).replace(/[^\d,]/g, "");
      expect(typed(keys)).toBe(keys);
      expect(read(typed(keys)), keys).toBe(minor);
    }
  });

  it("as the edit dialog will show it", () => {
    for (const minor of amounts) expect(read(amountText(minor))).toBe(minor);
  });
});
