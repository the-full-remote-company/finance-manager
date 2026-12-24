import type { ReactNode } from "react";
import { Name } from "./Name.js";
import { RowEnd } from "./RowEnd.js";

export interface ListRowProps {
  name: string;
  /** A percentage or a mark. It stays on the line of the amount. */
  detail?: ReactNode;
  amount: ReactNode;
  /** Below name and amount, across the full width, such as a bar. */
  children?: ReactNode;
}

/**
 * One entry of a card: its name and its amount (feature 010, FR-031).
 *
 * On a phone the name keeps its length. What does not fit beside it moves to the
 * next line together, on the right (feature 007, contracts/layout.md).
 */
export function ListRow({ name, detail, amount, children }: ListRowProps): ReactNode {
  return (
    <div className="ui-list-row">
      <div className="ui-list-row__line">
        <Name text={name} className="ui-list-row__name" />
        <RowEnd detail={detail} amount={amount} />
      </div>
      {children}
    </div>
  );
}
