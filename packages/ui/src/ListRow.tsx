import type { ReactNode } from "react";
import { Icon } from "./Icon.js";
import { Name } from "./Name.js";
import { RowEnd } from "./RowEnd.js";

/** What the link of a row needs. Spread it into the link. */
export interface ListRowLinkProps {
  className: string;
  "data-name": string;
  children: ReactNode;
}

export interface ListRowProps {
  name: string;
  /** Below the name, in small text, such as an account. */
  details?: ReactNode;
  /** A percentage or a mark. It stays on the line of the amount. */
  detail?: ReactNode;
  amount: ReactNode;
  /**
   * Opens what the row stands for. At the end of the row, and on a phone the
   * whole row. The caller renders it, because this package knows no addresses.
   */
  link?: { label: string; render: (props: ListRowLinkProps) => ReactNode };
  /** Below name and amount, across the full width, such as a bar. */
  children?: ReactNode;
}

/**
 * One entry of a card: its name and its amount (feature 010, FR-031).
 *
 * On a phone the name keeps its length. What does not fit beside it moves to the
 * next line together, on the right (feature 007, contracts/layout.md). A row with
 * a link always has its name alone on the first line there, and mark and amount
 * on the second, so that they stand at the same place in every row.
 */
export function ListRow({
  name,
  details,
  detail,
  amount,
  link,
  children,
}: ListRowProps): ReactNode {
  // A row that is a link has no second target in it. What the link opens shows
  // the complete name.
  const title =
    link === undefined ? (
      <Name text={name} className="ui-list-row__name" />
    ) : (
      <span className="ui-list-row__name" title={name}>
        {name}
      </span>
    );

  return (
    <div className={link === undefined ? "ui-list-row" : "ui-list-row ui-list-row--linked"}>
      <div className="ui-list-row__line">
        {details === undefined ? (
          title
        ) : (
          <div className="ui-list-row__main">
            {title}
            <div className="ui-list-row__details">{details}</div>
          </div>
        )}
        <RowEnd detail={detail} amount={amount} />
        {/* On a phone, components.css puts `data-name` before the word for screen
            readers: "Miete Bearbeiten", one target per row (feature 007, FR-020). */}
        {link?.render({
          className: "btn btn--ghost ui-list-row__link",
          "data-name": name,
          children: (
            <>
              <span className="ui-list-row__link-text">{link.label}</span>
              <span className="ui-list-row__link-mark">
                <Icon name="next" />
              </span>
            </>
          ),
        })}
      </div>
      {children}
    </div>
  );
}
