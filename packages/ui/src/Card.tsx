import type { ReactNode } from "react";

export interface CardProps {
  title?: ReactNode;
  /** Level of the title in the outline of the page. */
  headingLevel?: 2 | 3;
  /** Stands at the end of the title's line, or below it if both do not fit. */
  total?: ReactNode;
  /** The content reaches the edges of the card, for rows with lines across it. */
  flush?: boolean;
  children: ReactNode;
}

/** The white surface on which all content stands (feature 010, FR-001). */
export function Card({
  title,
  headingLevel = 2,
  total,
  flush = false,
  children,
}: CardProps): ReactNode {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="ui-card">
      {title === undefined ? null : (
        <div className="ui-card__header">
          <Heading>{title}</Heading>
          {total === undefined ? null : <span className="ui-card__total">{total}</span>}
        </div>
      )}
      {flush ? children : <div className="ui-card__body">{children}</div>}
    </div>
  );
}
