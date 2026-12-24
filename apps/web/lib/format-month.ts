/**
 * "2026-12" → "Dezember 2026", the one way to write a month (feature 010,
 * research R10). The date is midnight in UTC, so it is read in UTC too. West of
 * Greenwich, the local time zone would name the month before.
 */
export function formatMonthLong(month: string): string {
  return new Intl.DateTimeFormat("de-DE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01`));
}
