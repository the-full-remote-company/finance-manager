"use client";

import { Amount, Card, ListRow, MonthNav, Name, Notice, PageHeader } from "@finance/ui";
import { useTranslations } from "next-intl";
import { formatMonthLong } from "../../../lib/format-month.js";
import { trpc } from "../../../lib/trpc/browser.js";
import { useMonthFigures } from "../../../lib/use-month-figures.js";
import { usePlanningMonth } from "../../../lib/use-planning-month.js";
import { useRequireSession } from "../../../lib/use-require-session.js";
import { MonthContent } from "../_components/month-content.js";

type MoneyOut = { minor: string; currency: string };

interface TransferLine {
  commitmentId: string;
  name: string;
  sourceAccountId: string;
  sourceAccountName: string;
  sharePercent: number;
  fullAmount: MoneyOut;
  amount: MoneyOut;
}

interface TransferDestination {
  accountId: string;
  accountName: string;
  total: MoneyOut;
  lines: TransferLine[];
}

interface TransfersMonth {
  month: string;
  currency: string;
  destinations: TransferDestination[];
  retrievedAt: string;
}

/** Transfers have no view: always what leaves an account in that month. */
function loadTransfers(month: string): Promise<TransfersMonth> {
  return trpc.transfers.month.query({ month });
}

/**
 * T125–T126: per-month transfer instructions.
 *
 * Always cash view (OQ-2 from plan.md): a transfer instructs the user to
 * move money actually leaving an account this month, so there is no
 * presentation toggle here. `transfers.month` has no `presentation` parameter.
 *
 * Story 6 scenario 5: when no commitment routes anywhere, an explanatory
 * empty state is shown rather than a blank screen.
 *
 * The month is chosen as on the overview and the plan (feature 010, FR-014).
 */
export default function TransfersPage() {
  const ready = useRequireSession();
  const t = useTranslations("transfers");

  const planning = usePlanningMonth(ready);
  const { month, horizon } = planning;
  const figures = useMonthFigures({ month, horizon, load: loadTransfers });

  if (!ready) return null;

  const amount = (value: MoneyOut, label: string) => (
    <Amount
      value={{ minor: BigInt(value.minor), currency: value.currency }}
      direction="expense"
      directionLabel={label}
    />
  );

  return (
    <div>
      <PageHeader
        title={t("title")}
        actions={
          month === null ? undefined : (
            <MonthNav
              label={t("monthNavLabel")}
              month={formatMonthLong(month)}
              previousLabel={t("monthPrev")}
              nextLabel={t("monthNext")}
              onPrevious={planning.goToPrevious}
              onNext={planning.goToNext}
            />
          )
        }
      />

      {month === null ? null : (
        <>
          <Notice text={planning.goToPrevious === null ? t("horizonBoundaryFirst") : null} />
          <Notice text={planning.goToNext === null ? t("horizonBoundaryLast") : null} />

          <MonthContent state={figures}>
            {(data) =>
              data.destinations.length === 0 ? (
                <div data-testid="transfers-empty">
                  <Card>
                    <p>{t("empty")}</p>
                  </Card>
                </div>
              ) : (
                <div data-testid="transfers-list">
                  {data.destinations.map((destination) => (
                    <Card
                      key={destination.accountId}
                      flush
                      title={<Name text={destination.accountName} className="" />}
                      total={amount(destination.total, t("destinationTotalLabel"))}
                    >
                      {destination.lines.map((line) => (
                        <ListRow
                          key={line.commitmentId}
                          name={line.name}
                          amount={amount(line.amount, t("amountLabel"))}
                          details={
                            <div className="transfer-details">
                              <span className="transfer-details__source">
                                {t("fromLabel")}:{" "}
                                <Name text={line.sourceAccountName} className="" />
                              </span>
                              {line.sharePercent < 100 ? (
                                <span className="pill">
                                  {t("shareLabel")}: {String(line.sharePercent)}&thinsp;%
                                </span>
                              ) : null}
                            </div>
                          }
                        />
                      ))}
                    </Card>
                  ))}
                </div>
              )
            }
          </MonthContent>
        </>
      )}
    </div>
  );
}
