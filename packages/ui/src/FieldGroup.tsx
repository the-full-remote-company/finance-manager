import { useId, type ReactNode } from "react";
import { Card } from "./Card.js";

export interface FieldGroupProps {
  title: string;
  /** Level of the title in the outline of the page. */
  headingLevel?: 2 | 3;
  /** What to know before filling in the fields. */
  intro?: ReactNode;
  /** A message and buttons that belong to this group alone, below its fields. */
  actions?: ReactNode;
  /** The fields, in the order in which they are read and reached by keyboard. */
  children: ReactNode;
}

/**
 * Fields that belong together, in a card with their name (feature 010, FR-015,
 * research R11). Two columns from 48rem on, one below.
 */
export function FieldGroup({
  title,
  headingLevel = 2,
  intro,
  actions,
  children,
}: FieldGroupProps): ReactNode {
  const titleId = useId();
  return (
    <div className="ui-field-group" role="group" aria-labelledby={titleId}>
      <Card title={<span id={titleId}>{title}</span>} headingLevel={headingLevel}>
        {intro === undefined ? null : <p className="ui-field-group__intro">{intro}</p>}
        <div className="ui-field-group__fields">{children}</div>
        {actions === undefined ? null : <div className="ui-field-group__actions">{actions}</div>}
      </Card>
    </div>
  );
}
