import type { Money } from "@finance/core";
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { Icon } from "./Icon.js";
import { Table } from "./Table.js";

export interface OutlookChartMonth {
  id: string;
  /** "Dezember 2026", for the sentence and the list. */
  name: string;
  /** "Dez", below its bar on a tablet and a computer. */
  shortName: string;
  /** "D", below its bar on a phone. */
  initial: string;
  income: Money;
  /** Expenses and reserves together: the height of the bar. */
  combinedTotal: Money;
  /** Negative with a shortfall. */
  remaining: Money;
}

export interface OutlookChartTexts {
  month: string;
  income: string;
  combinedTotal: string;
  remaining: string;
  shortfall: string;
  /** Says in words what a striped bar means. */
  stripes: string;
  showList: string;
  /** An income that changes: from the smallest to the largest. */
  range: (from: string, to: string) => string;
  highest: (month: string, amount: string) => string;
  /** The whole chart for screen readers. `highest` is the sentence above. */
  description: (from: string, to: string, highest: string | null) => string;
}

export interface OutlookChartProps {
  months: readonly OutlookChartMonth[];
  /** The month to highlight, or one that is not among `months`. */
  chosen: string;
  /** The most expensive month, `null` if all are equal. */
  highest: string | null;
  texts: OutlookChartTexts;
  /** Writes an exact amount with its sign. */
  format: (value: Money) => string;
  /** Fixed at `"de-DE"`, as in `Amount`. */
  locale?: string;
}

/** Heights have four digits. They are never shown as an amount (research R6). */
const LENGTH = 10_000n;

/** Whole units of the currency. Rounded here, for display only (FR-025). */
function formatWhole({ minor, currency }: Money, locale: string): string {
  const digits =
    new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
    Number(minor) / 10 ** digits,
  );
}

/**
 * What the next twelve months cost, compared with the income (feature 010,
 * FR-024 to FR-029, research R5).
 *
 * The chart is one image with a text alternative. It is not operated, and the
 * list below it has every exact amount. All heights are shares of the largest
 * amount, bar or income, so nothing is ever higher than the chart.
 */
export function OutlookChart({
  months,
  chosen,
  highest,
  texts,
  format,
  locale = "de-DE",
}: OutlookChartProps): ReactNode {
  const plot = useRef<HTMLDivElement>(null);
  const room = useRoomForAmounts(plot);

  const largest = months.reduce(
    (max, { income, combinedTotal }) =>
      [income.minor, combinedTotal.minor].reduce((a, b) => (b > a ? b : a), max),
    0n,
  );
  const height = (minor: bigint) =>
    largest === 0n ? "0%" : `${String(Number((minor * LENGTH) / largest) / 100)}%`;

  const mostExpensive = months.find(({ id }) => id === highest);
  const sentence =
    mostExpensive === undefined
      ? null
      : texts.highest(mostExpensive.name, format(mostExpensive.combinedTotal));

  const incomes = months.map(({ income }) => income).sort((a, b) => (a.minor < b.minor ? -1 : 1));
  const [least, most] = [incomes[0], incomes.at(-1)].map((income) =>
    income === undefined ? "" : formatWhole(income, locale),
  ) as [string, string];

  const isShortfall = ({ remaining }: OutlookChartMonth) => remaining.minor < 0n;
  /** Repeats the name of its column, where a phone shows no head of the table. */
  const label = (text: string) => (
    <span className="ui-outlook__cell-label" aria-hidden="true">
      {text}
    </span>
  );
  const exact = (value: Money) => <span className="ui-outlook__exact">{format(value)}</span>;

  return (
    <div className="ui-outlook">
      <div
        role="img"
        aria-label={texts.description(months[0]?.name ?? "", months.at(-1)?.name ?? "", sentence)}
      >
        <p className="ui-outlook__legend">
          <span className="ui-outlook__line-sample" />
          {texts.income} {least === most ? most : texts.range(least, most)}
        </p>
        <div ref={plot} className={`ui-outlook__plot ui-outlook__plot--${room}`}>
          {months.map((month) => (
            <div key={month.id} className="ui-outlook__column">
              {month.combinedTotal.minor === 0n ? null : (
                <span
                  className={[
                    "ui-outlook__bar",
                    month.id === chosen ? "ui-tone--strong" : "ui-tone--light",
                    ...(isShortfall(month) ? ["ui-outlook__bar--shortfall"] : []),
                  ].join(" ")}
                  style={{ height: height(month.combinedTotal.minor) }}
                />
              )}
              <span className="ui-outlook__income" style={{ bottom: height(month.income.minor) }} />
            </div>
          ))}
          {months.map((month, index) => (
            <span
              key={month.id}
              className={`ui-outlook__amount${marks(month.id, chosen, highest)}`}
              style={
                {
                  bottom: height(month.combinedTotal.minor),
                  "--ui-outlook-center": (index + 0.5) / months.length,
                } as CSSProperties
              }
            >
              {formatWhole(month.combinedTotal, locale)}
            </span>
          ))}
        </div>
        <div className="ui-outlook__names">
          {months.map(({ id, shortName, initial }) => (
            <span key={id} className={`ui-outlook__name${marks(id, chosen, null)}`}>
              <span className="ui-outlook__initial">{initial}</span>
              <span className="ui-outlook__short">{shortName}</span>
            </span>
          ))}
        </div>
      </div>

      {sentence === null ? null : <p className="ui-outlook__sentence">{sentence}</p>}
      {months.some(isShortfall) ? <p className="ui-outlook__stripes">{texts.stripes}</p> : null}

      <details className="ui-outlook__list">
        <summary>
          {texts.showList}
          <Icon name="down" />
        </summary>
        <Table
          caption={texts.showList}
          emptyMessage=""
          rows={months}
          getRowKey={({ id }) => id}
          columns={[
            { key: "month", header: texts.month, render: ({ name }) => name },
            {
              key: "income",
              header: texts.income,
              align: "end",
              render: ({ income }) => (
                <>
                  {label(texts.income)}
                  {exact(income)}
                </>
              ),
            },
            {
              key: "combinedTotal",
              header: texts.combinedTotal,
              align: "end",
              render: ({ combinedTotal }) => (
                <>
                  {label(texts.combinedTotal)}
                  {exact(combinedTotal)}
                </>
              ),
            },
            {
              key: "remaining",
              header: texts.remaining,
              align: "end",
              render: (month) => (
                <>
                  {isShortfall(month) ? (
                    <span className="ui-outlook__shortfall">{texts.shortfall} </span>
                  ) : (
                    label(texts.remaining)
                  )}
                  {exact(month.remaining)}
                </>
              ),
            },
          ]}
        />
      </details>
    </div>
  );
}

function marks(id: string, chosen: string, highest: string | null): string {
  return `${id === chosen ? " ui-outlook--chosen" : ""}${id === highest ? " ui-outlook--highest" : ""}`;
}

/**
 * How many amounts have room above their bars: all of them, the highlighted and
 * the most expensive one, or only the latter (FR-029). On a phone it is never
 * more than two, which the style decides.
 */
export type RoomForAmounts = "all" | "two" | "one";

export interface AmountBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Between two amounts, so that they do not read as one. In pixels. */
const GAP = 4;

const beside = (a: AmountBox, b: AmountBox) => a.right + GAP <= b.left || b.right + GAP <= a.left;

export function roomForAmounts(
  all: readonly AmountBox[],
  chosen: AmountBox | undefined,
  highest: AmountBox | undefined,
): RoomForAmounts {
  // Next to each other, whatever their height: an amount that is wider than its
  // column would otherwise stand on the higher bar beside it.
  if (all.every((box, index) => index === 0 || beside(all[index - 1] ?? box, box))) return "all";
  if (chosen === undefined || highest === undefined || chosen === highest) return "two";
  const apart =
    beside(chosen, highest) || chosen.bottom <= highest.top || highest.bottom <= chosen.top;
  return apart ? "two" : "one";
}

function useRoomForAmounts(plot: RefObject<HTMLDivElement | null>): RoomForAmounts {
  const [room, setRoom] = useState<RoomForAmounts>("two");

  const size = useRef<ResizeObserver>(null);

  useLayoutEffect(() => {
    const element = plot.current;
    if (element === null) return;
    const measure = () => {
      // Amounts that are not shown keep their place, so they can be measured.
      const amounts = [...element.querySelectorAll(".ui-outlook__amount")];
      const boxes = amounts.map((amount) => amount.getBoundingClientRect());
      const marked = (mark: string) =>
        boxes[amounts.findIndex((amount) => amount.classList.contains(mark))];
      setRoom(roomForAmounts(boxes, marked("ui-outlook--chosen"), marked("ui-outlook--highest")));
    };
    measure();
    size.current = new ResizeObserver(measure);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      size.current?.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [plot]);

  // Another month or view moves the amounts too. Observing again makes the browser
  // measure once the whole page is laid out. Measuring right here would be too
  // early: parts of the page may still be about to reserve their height, and the
  // browser would move the scroll position.
  useLayoutEffect(() => {
    const element = plot.current;
    if (element === null) return;
    size.current?.unobserve(element);
    size.current?.observe(element);
  });

  return room;
}
