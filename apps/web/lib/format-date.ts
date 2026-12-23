/** "2026-11-01" → "1.11.2026". A date has no time zone, so none is applied. */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("de-DE", { timeZone: "UTC" }).format(new Date(date));
}
