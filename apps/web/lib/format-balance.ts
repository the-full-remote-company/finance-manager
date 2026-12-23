/**
 * The three cards above the figures of a month: income, expenses and what
 * remains. The sign is part of the text, because colour alone must not carry
 * the difference between a surplus and a shortfall (Article IV, FR-006 of
 * feature 006). Income and expenses are never negative.
 *
 * This is the display boundary where whole cents become a decimal number
 * (Article II).
 */
export function formatBalance(minor: string, currency: string): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(minor) / 100);
}

/** Exactly zero is not a shortfall. */
export function isShortfall(minor: string): boolean {
  return BigInt(minor) < 0n;
}
