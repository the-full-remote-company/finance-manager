import type { ReactNode } from "react";

/**
 * The end of a row or of a card's title: the amount, and before it a percentage
 * or a mark that never leaves its line. Only for parts of this package.
 */
export function RowEnd({ detail, amount }: { detail?: ReactNode; amount: ReactNode }): ReactNode {
  return (
    <span className="ui-row-end">
      {detail === undefined || detail === null ? null : (
        <span className="ui-row-end__detail">{detail}</span>
      )}
      <span className="ui-row-end__amount">{amount}</span>
    </span>
  );
}
