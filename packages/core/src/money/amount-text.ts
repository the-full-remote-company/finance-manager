/**
 * Reading amounts that a person typed or pasted (feature 005,
 * specs/005-exact-amount-entry/contracts/amount-text.md).
 *
 * The rule of this file: an amount is either read exactly or refused with a
 * reason. It is never rounded, cut off or guessed. The text is matched against
 * the few forms that are allowed, and its digits become a `bigint` directly —
 * there is no floating-point value on the way (Article II).
 *
 * German notation is fixed here on purpose. The app has one language, and the
 * settings of the device must not decide how many euros are meant.
 */

/** Why a text was refused. The caller turns this into a sentence. */
export type AmountTextProblem =
  "missing" | "negative" | "tooLarge" | "tooManyDecimals" | "unreadable";

export type AmountTextResult =
  | { readonly ok: true; readonly minor: bigint }
  | { readonly ok: false; readonly problem: AmountTextProblem };

/** FR-008: 999.999.999,99 €, in cents. */
export const MAX_AMOUNT_MINOR = 99_999_999_999n;

/** Non-breaking, narrow and thin spaces, as bank statements and `Intl` use them. */
const SPECIAL_SPACES = /[\u00a0\u2009\u202f]/g;

/** A hyphen, minus sign or dash in front of a figure, with or without "€". */
const NEGATIVE = /^[-\u2212\u2013]\s*€?\s*\d/;

/** `3000` · `12,5` · `3000,00` */
const PLAIN = /^(\d+)(?:,(\d{1,2}))?$/;

/** `12.50`: a single point with one or two digits can only separate cents. */
const DECIMAL_POINT = /^(\d+)\.(\d{1,2})$/;

/** `3.000` · `1.234.567,89` · `3 000,00`: complete groups, one kind of separator. */
const GROUPED = /^([1-9]\d{0,2}(?:(?:\.\d{3})+|(?: \d{3})+))(?:,(\d{1,2}))?$/;

/** `12,345` · `3,00000`: readable but for the digits after the second decimal. */
const TOO_MANY_DECIMALS = /^\d[\d. ]*,\d{3,}$/;

const refused = (problem: AmountTextProblem): AmountTextResult => ({ ok: false, problem });

/** Removes outer spaces and one euro sign, at the start or at the end. */
function withoutDecoration(text: string): string {
  const trimmed = text.replace(SPECIAL_SPACES, " ").trim();
  if (trimmed.startsWith("€")) return trimmed.slice(1).trim();
  if (trimmed.endsWith("€")) return trimmed.slice(0, -1).trim();
  return trimmed;
}

/** FR-003, FR-005 to FR-008. Never throws because of the text. */
export function readAmountText(text: string): AmountTextResult {
  const figure = withoutDecoration(text);
  if (figure === "") return refused("missing");
  if (NEGATIVE.test(figure)) return refused("negative");

  const match = PLAIN.exec(figure) ?? DECIMAL_POINT.exec(figure) ?? GROUPED.exec(figure);
  if (match === null) {
    return refused(TOO_MANY_DECIMALS.test(figure) ? "tooManyDecimals" : "unreadable");
  }

  const [, whole = "", decimals = ""] = match;
  const minor = BigInt(whole.replace(/[. ]/g, "") + decimals.padEnd(2, "0"));
  return minor > MAX_AMOUNT_MINOR ? refused("tooLarge") : { ok: true, minor };
}

const FIELD_FORMAT = new Intl.NumberFormat("de-DE", {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * An amount as the field shows it: `3000,00`, without thousands separators.
 *
 * `Intl.NumberFormat` gets the exact decimal as text, so it never passes
 * through a floating-point number.
 */
export function amountText(minor: bigint): string {
  if (minor < 0n) throw new RangeError("amountText: an entered amount cannot be negative");
  const cents = (minor % 100n).toString().padStart(2, "0");
  return FIELD_FORMAT.format(`${(minor / 100n).toString()}.${cents}` as `${number}`);
}

/** Where two texts differ: the length of their common start and common end. */
function commonEnds(previous: string, entered: string): { start: number; end: number } {
  const shorter = Math.min(previous.length, entered.length);
  let start = 0;
  while (start < shorter && previous[start] === entered[start]) start += 1;
  let end = 0;
  while (end < shorter - start && previous.at(-1 - end) === entered.at(-1 - end)) end += 1;
  return { start, end };
}

/**
 * What the field shows after an input (FR-002, FR-004, FR-007).
 *
 * One added character was typed; several at once were pasted, dictated or
 * filled in automatically. The difference matters for a point: typed, it
 * becomes a comma at once, pasted, it may separate thousands.
 */
export function nextAmountText(previous: string, entered: string): string {
  const { start, end } = commonEnds(previous, entered);
  const added = entered.slice(start, entered.length - end);

  if (added.length > 1) {
    const result = readAmountText(entered);
    return result.ok ? amountText(result.minor) : entered;
  }

  if (added !== "." && added !== ",") return entered;

  const before = entered.slice(0, start);
  const after = entered.slice(entered.length - end);
  return /[.,]/.test(before + after) ? previous : `${before},${after}`;
}
