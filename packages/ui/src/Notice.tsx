import type { ReactNode } from "react";

export interface NoticeProps {
  /** Why there is nothing to see, or `null` if there is no reason to say anything. */
  text: string | null;
}

/**
 * Says that something is empty, loading, not available offline, or could not be
 * loaded (feature 010, FR-031).
 *
 * Render it also without a text: screen readers do not reliably announce a
 * status region that appears together with its text.
 */
export function Notice({ text }: NoticeProps): ReactNode {
  return <div role="status">{text === null ? null : <p className="ui-notice">{text}</p>}</div>;
}
