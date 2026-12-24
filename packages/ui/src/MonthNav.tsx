import type { ReactNode } from "react";
import { Icon } from "./Icon.js";

export interface MonthNavProps {
  /** Name of the navigation for screen readers. */
  label: string;
  /** The chosen month in words. */
  month: string;
  previousLabel: string;
  nextLabel: string;
  /** `null` at the first month of the period. */
  onPrevious: (() => void) | null;
  /** `null` at the last month of the period. */
  onNext: (() => void) | null;
}

/** The chosen month between two arrows (feature 010, FR-014). */
export function MonthNav({
  label,
  month,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: MonthNavProps): ReactNode {
  return (
    <nav className="ui-month-nav" aria-label={label} data-testid="month-nav">
      <button
        type="button"
        className="ui-month-nav__arrow"
        aria-label={previousLabel}
        disabled={onPrevious === null}
        onClick={onPrevious ?? undefined}
      >
        <Icon name="previous" />
      </button>
      <span className="ui-month-nav__label" data-testid="month-label">
        {month}
      </span>
      <button
        type="button"
        className="ui-month-nav__arrow"
        aria-label={nextLabel}
        disabled={onNext === null}
        onClick={onNext ?? undefined}
      >
        <Icon name="next" />
      </button>
    </nav>
  );
}
