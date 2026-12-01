"use client";

import { Amount } from "@finance/ui";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { trpc } from "../../../lib/trpc/browser.js";
import { useRequireSession } from "../../../lib/use-require-session.js";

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

interface Horizon {
  firstMonth: string;
  lastMonth: string;
  currentMonth: string;
}

const PRESENTATION_STORAGE_KEY = "finance.dashboard.presentation";

function addMonthString(month: string, delta: number): string {
  const [yearPart, monthPart] = month.split("-");
  const year = Number(yearPart);
  const monthIndex = Number(monthPart) - 1;
  const total = year * 12 + monthIndex + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}`;
}

/** "2026-12" → "Dezember 2026" */
function formatMonthLong(month: string): string {
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(
    new Date(`${month}-01`),
  );
}

/**
 * Formats a minor-unit amount for KPI cards (no sign, absolute value).
 * The sign is communicated by the card's background colour, not by the number.
 * This is the display boundary where bigint → number conversion happens,
 * per Article II.
 */
function formatKpi(minor: string, currency: string): string {
  const digits = 2; // EUR always 2
  const abs = Math.abs(Number(minor)) / 10 ** digits;
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(abs);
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
  const [data, setData] = useState<DashboardMonth | null>(null);
  const [offline, setOffline] = useState(false);

  const cache = useRef(new Map<string, DashboardMonth>());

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

  const load = useCallback((targetMonth: string, targetPresentation: Presentation) => {
    const key = `${targetMonth}:${targetPresentation}`;
    const cached = cache.current.get(key);
    if (cached) {
      setData(cached);
      setOffline(false);
      return;
    }
    trpc.dashboard.month
      .query({ month: targetMonth, presentation: targetPresentation })
      .then((result) => {
        cache.current.set(key, result);
        setData(result);
        setOffline(false);
      })
      .catch(() => {
        setOffline(true);
      });
  }, []);

  useEffect(() => {
    if (!month) return;
    load(month, presentation);
  }, [month, presentation, load]);

  // T097: prefetch neighbours so month-switching is instant (SC-006).
  useEffect(() => {
    if (!month || !horizon) return;
    const prevMonth = addMonthString(month, -1);
    const nextMonth = addMonthString(month, 1);
    if (prevMonth >= horizon.firstMonth) {
      void trpc.dashboard.month
        .query({ month: prevMonth, presentation })
        .then((r) => cache.current.set(`${prevMonth}:${presentation}`, r))
        .catch(() => undefined);
    }
    if (nextMonth <= horizon.lastMonth) {
      void trpc.dashboard.month
        .query({ month: nextMonth, presentation })
        .then((r) => cache.current.set(`${nextMonth}:${presentation}`, r))
        .catch(() => undefined);
    }
  }, [month, presentation, horizon]);

  function choosePresentation(next: Presentation) {
    setPresentation(next);
    window.localStorage.setItem(PRESENTATION_STORAGE_KEY, next);
  }

  function goToMonth(delta: number) {
    if (!month || !horizon) return;
    const next = addMonthString(month, delta);
    if (next < horizon.firstMonth || next > horizon.lastMonth) return;
    setMonth(next);
  }

  if (!ready || !horizon || !month) return null;

  const atFirst = month <= horizon.firstMonth;
  const atLast = month >= horizon.lastMonth;
  const remainingNegative = data ? data.remaining.minor.startsWith("-") : false;

  return (
    <div>
      {/* ── Month navigator + presentation toggle ────────────────────── */}
      <div className="dash-header">
        <nav
          className="month-nav"
          aria-label={t("monthNavLabel")}
          data-testid="month-nav"
        >
          <button
            type="button"
            className="month-nav__btn"
            disabled={atFirst}
            onClick={() => { goToMonth(-1); }}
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
            onClick={() => { goToMonth(1); }}
            aria-label={t("monthNext")}
          >
            ›
          </button>
        </nav>

        <div className="seg" role="group" aria-label={t("presentationLabel")}>
          <button
            type="button"
            aria-pressed={presentation === "cash"}
            onClick={() => { choosePresentation("cash"); }}
          >
            {t("presentationCash")}
          </button>
          <button
            type="button"
            aria-pressed={presentation === "smoothed"}
            onClick={() => { choosePresentation("smoothed"); }}
          >
            {t("presentationSmoothed")}
          </button>
        </div>
      </div>

      {presentation === "smoothed" ? (
        <p className="presentation-hint">{t("presentationSmoothedHint")}</p>
      ) : null}

      {atFirst ? <p className="status-banner" role="status">{t("horizonBoundaryFirst")}</p> : null}
      {atLast  ? <p className="status-banner" role="status">{t("horizonBoundaryLast")}</p>  : null}
      {offline  ? <p className="status-banner" role="status">{t("notAvailableOffline")}</p>  : null}

      {data ? (
        <>
          {/* ── KPI summary cards ───────────────────────────────────── */}
          <div className="kpi-row">
            <div className="kpi-card">
              <div className="kpi-card__label">{t("incomeTitle")}</div>
              <div className="kpi-card__value">
                {formatKpi(data.income.total.minor, data.currency)}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-card__label">{t("expensesTitle")}</div>
              <div className="kpi-card__value">
                {formatKpi(data.combinedTotal.minor, data.currency)}
              </div>
            </div>

            <div className={`kpi-card ${remainingNegative ? "kpi-card--negative" : "kpi-card--positive"}`}>
              <div className="kpi-card__label">{t("remainingCardTitle")}</div>
              <div className="kpi-card__value">
                {formatKpi(data.remaining.minor, data.currency)}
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
                          <span className="cat-row__name">{cat.name}</span>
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
                        <span className="cat-row__name">{cat.name}</span>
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
          <p
            role="status"
            className="retrieved-pill pill"
            data-testid="retrieved-at"
          >
            {t("retrievedAt", {
              time: new Date(data.retrievedAt).toLocaleString("de-DE"),
            })}
          </p>
        </>
      ) : null}
    </div>
  );
}
