import type { ReactNode } from "react";

export interface TableColumn<Row> {
  key: string;
  header: string;
  render: (row: Row) => ReactNode;
  /** Right-aligns a numeric/money column without a raw colour or layout hack. */
  align?: "start" | "end";
}

export interface TableProps<Row> {
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  getRowKey: (row: Row) => string;
  caption: string;
  emptyMessage: string;
}

/**
 * A data table, not shipped by `@tfrc/product@1.1.0` (research.md Part C).
 * Built locally on plain semantic `<table>` markup and logged in
 * `PROMOTE.md` at use count 1.
 *
 * Real `<table>`/`<caption>`/`<th scope="col">` rather than the package's
 * `.list`/`.row` flex pattern: that pattern has "no web equivalent" per its
 * own source comment and is built for a single-column list of rows, not
 * tabular data with named columns a screen reader must announce as such
 * (Article IV).
 *
 * On a phone its rows are stacked (`.data-table` in `styles/components.css`).
 * The roles are written out, because some browsers drop the meaning of a table
 * when its display changes (feature 007, research R11).
 */
export function Table<Row>({
  columns,
  rows,
  getRowKey,
  caption,
  emptyMessage,
}: TableProps<Row>): ReactNode {
  if (rows.length === 0) {
    return <p>{emptyMessage}</p>;
  }

  return (
    // A table wide enough to need more columns than a phone viewport has
    // width for scrolls horizontally within this wrapper, rather than
    // compressing its columns until two cells visually overlap and one
    // starts intercepting the other's taps — found by an e2e test clicking
    // a commitment row's action link on a narrow viewport, where the
    // uncontained table had squeezed the amount column over it.
    <div style={{ overflowX: "auto" }}>
      <table className="data-table" role="table">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column.key}
                role="columnheader"
                scope="col"
                style={{ textAlign: column.align ?? "start" }}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={getRowKey(row)} role="row">
              {columns.map((column) => (
                <td key={column.key} role="cell" style={{ textAlign: column.align ?? "start" }}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
