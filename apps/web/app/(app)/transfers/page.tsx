"use client";

import { Amount, Name } from "@finance/ui";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { trpc } from "../../../lib/trpc/browser.js";
import { monthBeside, useMonthFigures, type Horizon } from "../../../lib/use-month-figures.js";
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
 * The month navigator reuses the same pattern as the dashboard (T096), stopping
 * at the horizon boundary with a clear indication.
 */
export default function TransfersPage() {
  const ready = useRequireSession();
  const t = useTranslations("transfers");

  const [horizon, setHorizon] = useState<Horizon | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    void trpc.dashboard.horizon.query().then((h) => {
      setHorizon(h);
      setMonth(h.currentMonth);
    });
  }, [ready]);

  const figures = useMonthFigures({ month, horizon, load: loadTransfers });

  function goToMonth(delta: number) {
    if (!month || !horizon) return;
    setMonth(monthBeside(month, delta, horizon) ?? month);
  }

  if (!ready) return null;

  const atFirst = month !== null && horizon !== null && month <= horizon.firstMonth;
  const atLast = month !== null && horizon !== null && month >= horizon.lastMonth;

  return (
    <section aria-labelledby="transfers-heading">
      <h1 id="transfers-heading">{t("title")}</h1>

      {/* Month navigator */}
      {month && horizon ? (
        <>
          <nav className="transfers-month" aria-label={t("monthNavLabel")}>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                goToMonth(-1);
              }}
              disabled={atFirst}
              aria-label={t("monthPrev")}
            >
              ←
            </button>
            <span aria-current="true">{month}</span>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                goToMonth(1);
              }}
              disabled={atLast}
              aria-label={t("monthNext")}
            >
              →
            </button>
          </nav>
          {/* Beside the row and not in it, so that it does not stay in view on a phone. */}
          {atFirst ? <p>{t("horizonBoundaryFirst")}</p> : null}
          {atLast ? <p>{t("horizonBoundaryLast")}</p> : null}
        </>
      ) : null}

      {/* Content */}
      {month && horizon ? (
        <MonthContent state={figures}>
          {(data) =>
            data.destinations.length === 0 ? (
              <div data-testid="transfers-empty">
                <p>{t("empty")}</p>
              </div>
            ) : (
              <div className="list" data-testid="transfers-list">
                {data.destinations.map((dest) => (
                  <section key={dest.accountId} aria-labelledby={`dest-${dest.accountId}`}>
                    <h2 id={`dest-${dest.accountId}`}>
                      <Name text={dest.accountName} className="block" />
                    </h2>
                    <div className="list">
                      {dest.lines.map((line) => (
                        <div className="row transfer-row" key={line.commitmentId}>
                          <div className="row__main">
                            <Name text={line.name} className="row__t block" />
                            <div className="row__s">
                              {t("fromLabel")}: <Name text={line.sourceAccountName} className="" />
                            </div>
                            {line.sharePercent < 100 ? (
                              <span className="pill">
                                {t("shareLabel")}: {String(line.sharePercent)}&thinsp;%
                              </span>
                            ) : null}
                          </div>
                          <Amount
                            value={{
                              minor: BigInt(line.amount.minor),
                              currency: line.amount.currency,
                            }}
                            direction="expense"
                            directionLabel={t("amountLabel")}
                          />
                        </div>
                      ))}
                    </div>
                    <p>
                      {t("totalLabel")}:{" "}
                      <Amount
                        value={{
                          minor: BigInt(dest.total.minor),
                          currency: dest.total.currency,
                        }}
                        direction="expense"
                        directionLabel={t("destinationTotalLabel")}
                      />
                    </p>
                  </section>
                ))}
              </div>
            )
          }
        </MonthContent>
      ) : null}
    </section>
  );
}
