/**
 * "2026-12" → "Dezember 2026", the one way to write a month (feature 010,
 * research R10). The date is midnight in UTC, so it is read in UTC too. West of
 * Greenwich, the local time zone would name the month before.
 */
export function formatMonthLong(month: string): string {
  return format(month, { month: "long", year: "numeric" });
}

/** "2026-12" → "Dez", or "D" where there is no room for more. */
export function formatMonthShort(month: string, width: "short" | "narrow"): string {
  return format(month, { month: width });
}

function format(month: string, parts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("de-DE", { ...parts, timeZone: "UTC" }).format(
    new Date(`${month}-01`),
  );
}
