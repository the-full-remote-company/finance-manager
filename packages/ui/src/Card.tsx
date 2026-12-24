import type { ReactNode } from "react";
import { RowEnd } from "./RowEnd.js";

export interface CardProps {
  title?: ReactNode;
  /** Level of the title in the outline of the page. */
  headingLevel?: 2 | 3;
  /** Stands at the end of the title's line, or below it if both do not fit. */
  total?: ReactNode;
  /** A percentage before the total, on the same line. Only with a total. */
  detail?: ReactNode;
  /** What the content shows, in small text at the end of the title's line. */
  note?: ReactNode;
  /** The content reaches the edges of the card, for rows with lines across it. */
  flush?: boolean;
  children: ReactNode;
}

/** The white surface on which all content stands (feature 010, FR-001). */
export function Card({
  title,
  headingLevel = 2,
  total,
  detail,
  note,
  flush = false,
  children,
}: CardProps): ReactNode {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="ui-card">
      {title === undefined ? null : (
        <div className="ui-card__header">
          <Heading>{title}</Heading>
          {note === undefined ? null : <span className="ui-card__note">{note}</span>}
          {total === undefined ? null : (
            <span className="ui-card__total">
              <RowEnd detail={detail} amount={total} />
            </span>
          )}
        </div>
      )}
      {flush ? children : <div className="ui-card__body">{children}</div>}
    </div>
  );
}
