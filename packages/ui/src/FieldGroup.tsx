import { useId, type ReactNode } from "react";
import { Card } from "./Card.js";

export interface FieldGroupProps {
  title: string;
  /** Level of the title in the outline of the page. */
  headingLevel?: 2 | 3;
  /** The fields, in the order in which they are read and reached by keyboard. */
  children: ReactNode;
}

/**
 * Fields that belong together, in a card with their name (feature 010, FR-015,
 * research R11). Two columns from 48rem on, one below.
 */
export function FieldGroup({ title, headingLevel = 2, children }: FieldGroupProps): ReactNode {
  const titleId = useId();
  return (
    <div className="ui-field-group" role="group" aria-labelledby={titleId}>
      <Card title={<span id={titleId}>{title}</span>} headingLevel={headingLevel}>
        <div className="ui-field-group__fields">{children}</div>
      </Card>
    </div>
  );
}
