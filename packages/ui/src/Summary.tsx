import type { Money } from "@finance/core";
import type { ReactNode } from "react";
import { ShareBar } from "./ShareBar.js";

export interface SummaryFigure {
  label: string;
  value: Money;
}

export interface SummaryProps {
  income: SummaryFigure;
  expenses: SummaryFigure;
  reserves: SummaryFigure;
  /** What is left, or what is missing. Its label says which of the two it is. */
  remaining: SummaryFigure;
  /** Writes an amount with its sign. */
  format: (value: Money) => string;
}

/**
 * The month at a glance (feature 010, FR-010, FR-011): what is left as the
 * largest figure, how the income is divided, and the four amounts as text.
 *
 * With a shortfall the whole of the bar is what is spent and set aside, so it
 * does not suggest that something is left.
 */
export function Summary({
  income,
  expenses,
  reserves,
  remaining,
  format,
}: SummaryProps): ReactNode {
  const spent = expenses.value.minor + reserves.value.minor;
  const whole = income.value.minor > spent ? income.value.minor : spent;
  const shortfall = remaining.value.minor < 0n;

  const amounts = [
    { ...income, tone: null },
    { ...expenses, tone: "strong" },
    { ...reserves, tone: "light" },
    // Nothing of the bar stands for what is missing.
    { ...remaining, tone: shortfall ? null : "rest" },
  ] as const;

  return (
    <div className={shortfall ? "ui-summary ui-summary--shortfall" : "ui-summary"}>
      <p className="ui-summary__label">{remaining.label}</p>
      <p className="ui-summary__figure">{format(remaining.value)}</p>
      <ShareBar
        whole={whole}
        parts={[
          { id: "expenses", value: expenses.value.minor, tone: "strong" },
          { id: "reserves", value: reserves.value.minor, tone: "light" },
        ]}
      />
      <dl className="ui-summary__amounts">
        {amounts.map(({ label, value, tone }, index) => (
          <div className="ui-summary__amount" key={index}>
            <dt>
              {tone === null ? null : (
                <span className={`ui-summary__sample ui-tone--${tone}`} aria-hidden="true" />
              )}
              {label}
            </dt>
            <dd>{format(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
