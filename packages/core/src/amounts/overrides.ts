import { isDueMonth, type Rhythm } from "../projection/index.js";
import { isActiveInMonth } from "../time/activity-window.js";

export type OverrideCheckResult = "ok" | "MONTH_NOT_ACTIVE" | "MONTH_NOT_DUE";

/**
 * Whether `month` is eligible to have an override set on this commitment.
 *
 * FR-024: the month must lie within the commitment's active window.
 * OQ-1 / MONTH_NOT_DUE: for non-monthly commitments, the month must also be
 * a due month — an override replaces a charge, and a non-due month of a
 * non-monthly commitment has no charge to replace. For monthly commitments,
 * every active month is a due month, so this check is always "ok" when active.
 */
export function checkOverrideMonth(
  month: number,
  startMonth: number,
  endMonth: number | null,
  rhythm: Rhythm,
  anchorMonth: number | null,
): OverrideCheckResult {
  if (!isActiveInMonth(month, startMonth, endMonth)) {
    return "MONTH_NOT_ACTIVE";
  }
  if (!isDueMonth(month, rhythm, anchorMonth)) {
    return "MONTH_NOT_DUE";
  }
  return "ok";
}
