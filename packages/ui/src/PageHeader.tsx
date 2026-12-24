import type { ReactNode } from "react";

export interface PageHeaderProps {
  title: string;
  /** What can be done on this page, at the end of the title's line. */
  actions?: ReactNode;
}

/** The one title of a page, and its actions (feature 010, FR-031). */
export function PageHeader({ title, actions }: PageHeaderProps): ReactNode {
  return (
    <div className="ui-page-header">
      <h1>{title}</h1>
      {actions === undefined ? null : <div className="ui-page-header__actions">{actions}</div>}
    </div>
  );
}
