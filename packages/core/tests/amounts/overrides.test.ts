import { describe, expect, it } from "vitest";
import { checkOverrideMonth } from "../../src/amounts/overrides.js";

// 2026 month indices
const JAN = 2026 * 12 + 0;
const FEB = 2026 * 12 + 1;
const MAR = 2026 * 12 + 2;
const APR = 2026 * 12 + 3;

describe("checkOverrideMonth (T133)", () => {
  it("ok: an active month on a monthly commitment is always due", () => {
    expect(checkOverrideMonth(JAN, JAN, null, "monthly", null)).toBe("ok");
    expect(checkOverrideMonth(MAR, JAN, null, "monthly", null)).toBe("ok");
  });

  it("MONTH_NOT_ACTIVE: month before the commitment's start (FR-024)", () => {
    expect(checkOverrideMonth(JAN, FEB, null, "monthly", null)).toBe("MONTH_NOT_ACTIVE");
  });

  it("MONTH_NOT_ACTIVE: month after the commitment's end (FR-024)", () => {
    expect(checkOverrideMonth(APR, JAN, MAR, "monthly", null)).toBe("MONTH_NOT_ACTIVE");
  });

  it("ok: the end month itself is active and eligible", () => {
    expect(checkOverrideMonth(MAR, JAN, MAR, "monthly", null)).toBe("ok");
  });

  it("ok: an active due month on a quarterly commitment", () => {
    // Quarterly anchored to Jan: due months are Jan, Apr, Jul, Oct.
    expect(checkOverrideMonth(APR, JAN, null, "quarterly", JAN)).toBe("ok");
  });

  it("MONTH_NOT_DUE: an active but non-due month on a quarterly commitment (OQ-1)", () => {
    // Feb is active (startMonth = Jan) but not a due month (quarterly → Jan, Apr, …).
    expect(checkOverrideMonth(FEB, JAN, null, "quarterly", JAN)).toBe("MONTH_NOT_DUE");
  });

  it("MONTH_NOT_DUE: for a one_off commitment only the anchor month is due", () => {
    // one_off anchored to Jan: only Jan is due. Mar is active but not due.
    expect(checkOverrideMonth(MAR, JAN, null, "one_off", JAN)).toBe("MONTH_NOT_DUE");
  });

  it("ok: the anchor month of a one_off is due", () => {
    expect(checkOverrideMonth(JAN, JAN, null, "one_off", JAN)).toBe("ok");
  });

  it("MONTH_NOT_ACTIVE takes priority over MONTH_NOT_DUE", () => {
    // A month before start is inactive regardless of whether it would be due.
    // Quarterly anchored to Apr: Apr is due but Jan is before the start (startMonth = APR).
    expect(checkOverrideMonth(JAN, APR, null, "quarterly", APR)).toBe("MONTH_NOT_ACTIVE");
  });
});
