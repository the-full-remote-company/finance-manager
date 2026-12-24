import { afterEach, describe, expect, it } from "vitest";
import { formatMonthLong } from "../../lib/format-month.js";

/** Feature 010, FR-014 and research R10: one way to write a month. */
describe("the name of a month", () => {
  const before = process.env.TZ;
  afterEach(() => {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  });

  it.each(["Europe/Berlin", "America/New_York", "Pacific/Auckland"])(
    "is that of the month, also in the time zone %s",
    (zone) => {
      process.env.TZ = zone;
      expect(formatMonthLong("2026-12")).toBe("Dezember 2026");
      expect(formatMonthLong("2027-01")).toBe("Januar 2027");
    },
  );
});
