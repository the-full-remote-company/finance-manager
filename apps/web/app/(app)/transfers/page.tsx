"use client";

import { Amount } from "@finance/ui";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { trpc } from "../../../lib/trpc/browser.js";
import { useRequireSession } from "../../../lib/use-require-session.js";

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

interface Horizon {
  firstMonth: string;
  lastMonth: string;
  currentMonth: string;
}

function addMonthString(month: string, delta: number): string {
  const [yearPart, monthPart] = month.split("-");
  const year = Number(yearPart);
  const monthIndex = Number(monthPart) - 1;
  const total = year * 12 + monthIndex + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}`;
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
  const [data, setData] = useState<TransfersMonth | null>(null);

  // Cache keyed by month string — prefetch ±1 so navigation is local.
  const cache = useRef(new Map<string, TransfersMonth>());

  const fetchMonth = useCallback(
    async (m: string) => {
      const cached = cache.current.get(m);
      if (cached) {
        setData(cached);
        return;
      }
      try {
        const result = await trpc.transfers.month.query({ month: m });
        cache.current.set(m, result);
        setData(result);
      } catch {
        // MONTH_OUT_OF_HORIZON or network error — data stays null
      }
    },
    [],
  );

  useEffect(() => {
    if (!ready) return;
    void trpc.dashboard.horizon.query().then((h) => {
      setHorizon(h);
      setMonth(h.currentMonth);
    });
  }, [ready]);

  useEffect(() => {
    if (!month || !horizon) return;
    void fetchMonth(month);

    // Prefetch the two neighbouring months (SC-006 / T097 pattern).
    const prev = addMonthString(month, -1);
    const next = addMonthString(month, 1);
    if (prev >= horizon.firstMonth) void fetchMonth(prev);
    if (next <= horizon.lastMonth) void fetchMonth(next);
  }, [month, horizon, fetchMonth]);

  if (!ready) return null;

  const atFirst = month !== null && horizon !== null && month <= horizon.firstMonth;
  const atLast = month !== null && horizon !== null && month >= horizon.lastMonth;

  return (
    <section aria-labelledby="transfers-heading">
      <h1 id="transfers-heading">{t("title")}</h1>

      {/* Month navigator */}
      {month && horizon ? (
        <nav aria-label={t("monthNavLabel")}>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              if (!atFirst) setMonth(addMonthString(month, -1));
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
              if (!atLast) setMonth(addMonthString(month, 1));
            }}
            disabled={atLast}
            aria-label={t("monthNext")}
          >
            →
          </button>
          {atFirst ? <p>{t("horizonBoundaryFirst")}</p> : null}
          {atLast ? <p>{t("horizonBoundaryLast")}</p> : null}
        </nav>
      ) : null}

      {/* Content */}
      {data ? (
        data.destinations.length === 0 ? (
          <div data-testid="transfers-empty">
            <p>{t("empty")}</p>
          </div>
        ) : (
          <div className="list" data-testid="transfers-list">
            {data.destinations.map((dest) => (
              <section key={dest.accountId} aria-labelledby={`dest-${dest.accountId}`}>
                <h2 id={`dest-${dest.accountId}`}>{dest.accountName}</h2>
                <div className="list">
                  {dest.lines.map((line) => (
                    <div className="row" key={line.commitmentId}>
                      <div className="row__main">
                        <div className="row__t">{line.name}</div>
                        <div className="row__d">{t("fromLabel")}: {line.sourceAccountName}</div>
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
      ) : null}
    </section>
  );
}
