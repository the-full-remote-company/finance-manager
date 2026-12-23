"use client";

import { Amount, Name } from "@finance/ui";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { formatBalance, isShortfall } from "../../../lib/format-balance.js";
import { trpc } from "../../../lib/trpc/browser.js";
import { monthBeside, useMonthFigures, type Horizon } from "../../../lib/use-month-figures.js";
import { useRequireSession } from "../../../lib/use-require-session.js";
import { MonthContent } from "../_components/month-content.js";

type Presentation = "cash" | "smoothed";
type MoneyOut = { minor: string; currency: string };

interface Line {
  commitmentId: string;
  name: string;
  amount: MoneyOut;
  isDue: boolean;
}

interface IncomeLine {
  commitmentId: string;
  name: string;
  categoryId: string;
  amount: MoneyOut;
}

interface CategoryTotal {
  categoryId: string;
  name: string;
  total: MoneyOut;
  percentOfIncome: { numerator: string; denominator: string } | null;
  lines: Line[];
}

interface DashboardMonth {
  month: string;
  presentation: Presentation;
  currency: string;
  income: { total: MoneyOut; lines: IncomeLine[] };
  expenseCategories: CategoryTotal[];
  expenseTotal: MoneyOut;
  reservesTotal: MoneyOut;
  reserveCategories: CategoryTotal[];
  combinedTotal: MoneyOut;
  remaining: MoneyOut;
  retrievedAt: string;
}

const PRESENTATION_STORAGE_KEY = "finance.dashboard.presentation";

/** "2026-12" → "Dezember 2026" */
function formatMonthLong(month: string): string {
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(
    new Date(`${month}-01`),
  );
}

/** Returns the percentage as a 0–100 number for progress-bar width, capped at 100. */
function pctWidth(percent: { numerator: string; denominator: string } | null): number {
  if (!percent) return 0;
  const n = Number(percent.numerator);
  const d = Number(percent.denominator);
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return 0;
  return Math.min(100, Math.max(0, (n / d) * 100));
}

/** Formats a percentage for display next to a category row ("43 %"). */
function formatPct(percent: { numerator: string; denominator: string } | null): string | null {
  if (!percent) return null;
  const pct = pctWidth(percent);
  if (pct === 0) return null;
  return new Intl.NumberFormat("de-DE", {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(pct / 100);
}

export default function DashboardPage() {
  const ready = useRequireSession();
  const t = useTranslations("dashboard");

  const [horizon, setHorizon] = useState<Horizon | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [presentation, setPresentation] = useState<Presentation>("cash");

  useEffect(() => {
    const stored = window.localStorage.getItem(PRESENTATION_STORAGE_KEY);
    if (stored === "cash" || stored === "smoothed") setPresentation(stored);
  }, []);

  useEffect(() => {
    if (!ready) return;
    void trpc.dashboard.horizon.query().then((result) => {
      setHorizon(result);
      setMonth((current) => current ?? result.currentMonth);
    });
  }, [ready]);

  const load = useCallback(
    (target: string): Promise<DashboardMonth> =>
      trpc.dashboard.month.query({ month: target, presentation }),
    [presentation],
  );
  const figures = useMonthFigures({ month, view: presentation, horizon, load });

  function choosePresentation(next: Presentation) {
    setPresentation(next);
    window.localStorage.setItem(PRESENTATION_STORAGE_KEY, next);
  }

  function goToMonth(delta: number) {
    if (!month || !horizon) return;
    setMonth(monthBeside(month, delta, horizon) ?? month);
  }

  if (!ready || !horizon || !month) return null;

  const atFirst = month <= horizon.firstMonth;
  const atLast = month >= horizon.lastMonth;

  return (
    <div>
      <div className="cl-page-header">
        <h1>{t("title")}</h1>
      </div>

      {/* ── Month navigator + presentation toggle ────────────────────── */}
      <div className="dash-header">
        <nav className="month-nav" aria-label={t("monthNavLabel")} data-testid="month-nav">
          <button
            type="button"
            className="month-nav__btn"
            disabled={atFirst}
            onClick={() => {
              goToMonth(-1);
            }}
            aria-label={t("monthPrev")}
          >
            ‹
          </button>
          <span className="month-nav__label" data-testid="month-label">
            {formatMonthLong(month)}
          </span>
          <button
            type="button"
            className="month-nav__btn"
            disabled={atLast}
            onClick={() => {
              goToMonth(1);
            }}
            aria-label={t("monthNext")}
          >
            ›
          </button>
        </nav>

        <div className="seg" role="group" aria-label={t("presentationLabel")}>
          <button
            type="button"
            aria-pressed={presentation === "cash"}
            onClick={() => {
              choosePresentation("cash");
            }}
          >
            {t("presentationCash")}
          </button>
          <button
            type="button"
            aria-pressed={presentation === "smoothed"}
            onClick={() => {
              choosePresentation("smoothed");
            }}
          >
            {t("presentationSmoothed")}
          </button>
        </div>
      </div>

      {presentation === "smoothed" ? (
        <p className="presentation-hint">{t("presentationSmoothedHint")}</p>
      ) : null}

      {atFirst ? (
        <p className="status-banner" role="status">
          {t("horizonBoundaryFirst")}
        </p>
      ) : null}
      {atLast ? (
        <p className="status-banner" role="status">
          {t("horizonBoundaryLast")}
        </p>
      ) : null}

      <MonthContent state={figures}>
        {(data) => (
          <>
            {/* ── KPI summary cards ───────────────────────────────────── */}
            <div className="kpi-row">
              <div className="kpi-card">
                <div className="kpi-card__label">{t("incomeTitle")}</div>
                <div className="kpi-card__value">
                  {formatBalance(data.income.total.minor, data.currency)}
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-card__label">{t("expensesTitle")}</div>
                <div className="kpi-card__value">
                  {formatBalance(data.combinedTotal.minor, data.currency)}
                </div>
              </div>

              <div
                className={`kpi-card ${isShortfall(data.remaining.minor) ? "kpi-card--negative" : "kpi-card--positive"}`}
              >
                <div className="kpi-card__label">
                  {isShortfall(data.remaining.minor)
                    ? t("remainingNegative")
                    : t("remainingCardTitle")}
                </div>
                <div className="kpi-card__value">
                  {formatBalance(data.remaining.minor, data.currency)}
                </div>
              </div>
            </div>

            {/* ── Expense categories ──────────────────────────────────── */}
            <div className="card">
              <div className="card__header">
                <h2>{t("expensesByCategoryTitle")}</h2>
              </div>
              <div className="card__body">
                {data.expenseCategories.length === 0 ? (
                  <p>{t("expensesEmpty")}</p>
                ) : (
                  <div className="cat-rows">
                    {data.expenseCategories.map((cat) => {
                      const pct = formatPct(cat.percentOfIncome);
                      const width = pctWidth(cat.percentOfIncome);
                      return (
                        <div className="cat-row" key={cat.categoryId}>
                          <div className="cat-row__meta">
                            <Name text={cat.name} className="cat-row__name" />
                            <span className="line-end md:contents">
                              {pct ? (
                                <span
                                  className="cat-row__pct"
                                  data-testid={`percent-${cat.categoryId}`}
                                >
                                  {pct}
                                </span>
                              ) : null}
                              <span className="cat-row__amount">
                                <Amount
                                  value={{
                                    minor: BigInt(cat.total.minor),
                                    currency: cat.total.currency,
                                  }}
                                  direction="expense"
                                  directionLabel={t("directionExpense")}
                                />
                              </span>
                            </span>
                          </div>
                          {width > 0 ? (
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{ width: `${width.toFixed(1)}%` }}
                                aria-hidden="true"
                              />
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                    <div className="cat-row cat-row--total">
                      <div className="cat-row__meta">
                        <span className="cat-row__name">{t("totalRow")}</span>
                        <span className="cat-row__amount">
                          <Amount
                            value={{
                              minor: BigInt(data.expenseTotal.minor),
                              currency: data.currency,
                            }}
                            direction="expense"
                            directionLabel={t("directionExpense")}
                          />
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── Reserves ────────────────────────────────────────────── */}
            {data.reserveCategories.length > 0 ? (
              <div className="card">
                <div className="card__header">
                  <h2>{t("reservesCardTitle")}</h2>
                </div>
                <div className="card__body">
                  <div className="cat-rows">
                    {data.reserveCategories.map((cat) => (
                      <div className="cat-row" key={cat.categoryId}>
                        <div className="cat-row__meta">
                          <Name text={cat.name} className="cat-row__name" />
                          <span className="line-end md:contents">
                            {/* T118: a reserve is status, not money direction —
                            .pill with neither --gain nor --loss (Article V). */}
                            <span className="pill">{t("reservePillLabel")}</span>
                            <span className="cat-row__amount">
                              <Amount
                                value={{
                                  minor: BigInt(cat.total.minor),
                                  currency: cat.total.currency,
                                }}
                                direction="expense"
                                directionLabel={t("directionExpense")}
                              />
                            </span>
                          </span>
                        </div>
                      </div>
                    ))}
                    <div className="cat-row cat-row--total">
                      <div className="cat-row__meta">
                        <span className="cat-row__name">{t("totalRow")}</span>
                        <span className="cat-row__amount">
                          <Amount
                            value={{
                              minor: BigInt(data.reservesTotal.minor),
                              currency: data.currency,
                            }}
                            direction="expense"
                            directionLabel={t("directionExpense")}
                          />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* ── Retrieval timestamp (T100) ───────────────────────────── */}
            <p role="status" className="retrieved-pill pill" data-testid="retrieved-at">
              {t("retrievedAt", {
                time: new Date(data.retrievedAt).toLocaleString("de-DE"),
              })}
            </p>
          </>
        )}
      </MonthContent>
    </div>
  );
}
