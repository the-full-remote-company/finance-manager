import { afterEach, describe, expect, it } from "vitest";
import { formatMonthLong, formatMonthShort } from "../../lib/format-month.js";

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
      expect(formatMonthShort("2026-12", "short")).toBe("Dez");
      expect(formatMonthShort("2026-12", "narrow")).toBe("D");
    },
  );

  it("is the same length in the chart for every month", () => {
    const months = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
    expect(months.map((month) => formatMonthShort(`2027-${month}`, "short")).join(" ")).toBe(
      "Jan Feb Mär Apr Mai Jun Jul Aug Sep Okt Nov Dez",
    );
  });
});
