/**
 * The next twelve months of `dashboard.outlook` (feature 010, FR-024 to FR-027,
 * specs/010-design-foundation/data-model.md).
 *
 * Every month is calculated by `aggregateMonth`, so it equals the summary of
 * that month to the cent. Nothing is calculated a second way here.
 */
import type { Money } from "../money/money.js";
import { addMonths } from "../time/year-month.js";
import { aggregateMonth, type AggregateInput, type Presentation } from "./aggregate.js";

const OUTLOOK_MONTHS = 12;

export interface OutlookInput extends Omit<AggregateInput, "month"> {
  /** The current month. The eleven after it follow. */
  readonly firstMonth: number;
}

export interface OutlookMonth {
  readonly month: number;
  readonly income: Money;
  /** Expenses with reserves. */
  readonly combinedTotal: Money;
  /** Negative with a shortfall. */
  readonly remaining: Money;
}

export interface Outlook {
  readonly presentation: Presentation;
  readonly currency: string;
  readonly months: readonly OutlookMonth[];
  /** The first month with the largest `combinedTotal`. `null` if all are equal. */
  readonly highestMonth: number | null;
}

export function aggregateOutlook({ firstMonth, ...input }: OutlookInput): Outlook {
  const months = Array.from({ length: OUTLOOK_MONTHS }, (_, index): OutlookMonth => {
    const month = addMonths(firstMonth, index);
    const { income, combinedTotal, remaining } = aggregateMonth({ ...input, month });
    return { month, income: income.total, combinedTotal, remaining };
  });

  const { presentation, currency } = input;
  return { presentation, currency, months, highestMonth: highestOf(months) };
}

function highestOf(months: readonly OutlookMonth[]): number | null {
  const minors = months.map(({ combinedTotal }) => combinedTotal.minor);
  const largest = minors.reduce((max, minor) => (minor > max ? minor : max), 0n);
  if (minors.every((minor) => minor === largest)) return null;
  return months[minors.indexOf(largest)]?.month ?? null;
}
