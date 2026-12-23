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

interface PlanLine {
  commitmentId: string;
  name: string;
  amount: MoneyOut;
  isDue: boolean;
}

interface CategorySection {
  categoryId: string;
  name: string;
  total: MoneyOut;
  percentOfIncome: { numerator: string; denominator: string } | null;
  lines: PlanLine[];
}

interface PlanMonth {
  month: string;
  presentation: Presentation;
  currency: string;
  income: {
    total: MoneyOut;
    lines: { commitmentId: string; name: string; categoryId: string; amount: MoneyOut }[];
  };
  expenseCategories: CategorySection[];
  expenseTotal: MoneyOut;
  reservesTotal: MoneyOut;
  reserveCategories: CategorySection[];
  combinedTotal: MoneyOut;
  remaining: MoneyOut;
  retrievedAt: string;
}

const PRESENTATION_KEY = "finance.dashboard.presentation";

function formatMonthLong(month: string): string {
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(
    new Date(`${month}-01`),
  );
}

function formatPct(p: { numerator: string; denominator: string } | null): string | null {
  if (!p) return null;
  const n = Number(p.numerator),
    d = Number(p.denominator);
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return null;
  const pct = Math.min(100, (n / d) * 100);
  if (pct < 0.5) return null;
  return new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 0 }).format(
    pct / 100,
  );
}

/**
 * Monthly plan — the same data as the dashboard but with every individual
 * commitment line visible, grouped by category, so the user can see exactly
 * which position contributes what in the selected month.
 */
export default function PlanPage() {
  const ready = useRequireSession();
  const t = useTranslations("plan");
  const tDash = useTranslations("dashboard");

  const [horizon, setHorizon] = useState<Horizon | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [presentation, setPresentation] = useState<Presentation>("cash");

  useEffect(() => {
    const stored = window.localStorage.getItem(PRESENTATION_KEY);
    if (stored === "cash" || stored === "smoothed") setPresentation(stored);
  }, []);

  useEffect(() => {
    if (!ready) return;
    void trpc.dashboard.horizon.query().then((h) => {
      setHorizon(h);
      setMonth((cur) => cur ?? h.currentMonth);
    });
  }, [ready]);

  const load = useCallback(
    (target: string): Promise<PlanMonth> =>
      trpc.dashboard.month.query({ month: target, presentation }),
    [presentation],
  );
  const figures = useMonthFigures({ month, view: presentation, horizon, load });

  function choosePresentation(p: Presentation) {
    setPresentation(p);
    window.localStorage.setItem(PRESENTATION_KEY, p);
  }

  function goToMonth(delta: number) {
    if (!month || !horizon) return;
    setMonth(monthBeside(month, delta, horizon) ?? month);
  }

  if (!ready || !horizon || !month) return null;

  const atFirst = month <= horizon.firstMonth;
  const atLast = month >= horizon.lastMonth;

  function PlanLines({ lines, direction }: { lines: PlanLine[]; direction: "income" | "expense" }) {
    return (
      <>
        {lines.map((line) => (
          <div className="pl-row" key={line.commitmentId}>
            <Name text={line.name} className="pl-row__name" />
            <span className="line-end md:contents">
              {presentation === "smoothed" && !line.isDue ? (
                <span className="pl-row__smoothed">{t("smoothedBadge")}</span>
              ) : null}
              <span className="pl-row__amount">
                <Amount
                  value={{ minor: BigInt(line.amount.minor), currency: line.amount.currency }}
                  direction={direction}
                  directionLabel={
                    direction === "income" ? tDash("directionIncome") : tDash("directionExpense")
                  }
                />
              </span>
            </span>
          </div>
        ))}
      </>
    );
  }

  function CategoryCard({
    section,
    direction,
  }: {
    section: CategorySection;
    direction: "income" | "expense";
  }) {
    const pct = formatPct(section.percentOfIncome);
    return (
      <div className="card" style={{ marginBottom: "0.75rem" }}>
        <div className="pl-section-header">
          <Name text={section.name} className="pl-section-header__title" />
          <span className="line-end md:contents">
            {pct ? <span className="pl-section-header__pct">{pct}</span> : null}
            <span className="pl-section-header__total">
              <Amount
                value={{ minor: BigInt(section.total.minor), currency: section.total.currency }}
                direction={direction}
                directionLabel={
                  direction === "income" ? tDash("directionIncome") : tDash("directionExpense")
                }
              />
            </span>
          </span>
        </div>
        <PlanLines lines={section.lines} direction={direction} />
      </div>
    );
  }

  return (
    <div>
      {/* Only for screen readers: on a computer this page never showed a title. */}
      <h1 className="sr-only">{t("title")}</h1>

      {/* ── Month navigator + presentation toggle ── */}
      <div className="dash-header">
        <nav className="month-nav" aria-label={tDash("monthNavLabel")} data-testid="month-nav">
          <button
            type="button"
            className="month-nav__btn"
            disabled={atFirst}
            onClick={() => {
              goToMonth(-1);
            }}
            aria-label={tDash("monthPrev")}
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
            aria-label={tDash("monthNext")}
          >
            ›
          </button>
        </nav>

        <div className="seg" role="group" aria-label={tDash("presentationLabel")}>
          <button
            type="button"
            aria-pressed={presentation === "cash"}
            onClick={() => {
              choosePresentation("cash");
            }}
          >
            {tDash("presentationCash")}
          </button>
          <button
            type="button"
            aria-pressed={presentation === "smoothed"}
            onClick={() => {
              choosePresentation("smoothed");
            }}
          >
            {tDash("presentationSmoothed")}
          </button>
        </div>
      </div>

      {presentation === "smoothed" ? (
        <p className="presentation-hint">{tDash("presentationSmoothedHint")}</p>
      ) : null}
      {atFirst ? (
        <p className="status-banner" role="status">
          {tDash("horizonBoundaryFirst")}
        </p>
      ) : null}
      {atLast ? (
        <p className="status-banner" role="status">
          {tDash("horizonBoundaryLast")}
        </p>
      ) : null}

      <MonthContent state={figures}>
        {(data) => (
          <>
            {/* ── KPI summary ── */}
            <div className="kpi-row">
              <div className="kpi-card">
                <div className="kpi-card__label">{tDash("incomeTitle")}</div>
                <div className="kpi-card__value">
                  {formatBalance(data.income.total.minor, data.currency)}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-card__label">{tDash("expensesTitle")}</div>
                <div className="kpi-card__value">
                  {formatBalance(data.combinedTotal.minor, data.currency)}
                </div>
              </div>
              <div
                className={`kpi-card ${isShortfall(data.remaining.minor) ? "kpi-card--negative" : "kpi-card--positive"}`}
              >
                <div className="kpi-card__label">
                  {isShortfall(data.remaining.minor)
                    ? tDash("remainingNegative")
                    : tDash("remainingCardTitle")}
                </div>
                <div className="kpi-card__value">
                  {formatBalance(data.remaining.minor, data.currency)}
                </div>
              </div>
            </div>

            {/* ── Income — all lines ── */}
            {data.income.lines.length > 0 ? (
              <div className="card" style={{ marginBottom: "0.75rem" }}>
                <div className="pl-section-header">
                  <Name text={t("incomeSection")} className="pl-section-header__title" />
                  <span className="pl-section-header__total">
                    <Amount
                      value={{ minor: BigInt(data.income.total.minor), currency: data.currency }}
                      direction="income"
                      directionLabel={tDash("directionIncome")}
                    />
                  </span>
                </div>
                {data.income.lines.map((line) => (
                  <div className="pl-row" key={line.commitmentId}>
                    <Name text={line.name} className="pl-row__name" />
                    <span className="pl-row__amount">
                      <Amount
                        value={{ minor: BigInt(line.amount.minor), currency: line.amount.currency }}
                        direction="income"
                        directionLabel={tDash("directionIncome")}
                      />
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {/* ── Expense categories — fully expanded ── */}
            {data.expenseCategories.map((sec) => (
              <CategoryCard key={sec.categoryId} section={sec} direction="expense" />
            ))}

            {/* ── Reserves ── */}
            {data.reserveCategories.map((sec) => (
              <CategoryCard key={sec.categoryId} section={sec} direction="expense" />
            ))}

            {/* ── Retrieved-at ── */}
            <p role="status" className="retrieved-pill pill" data-testid="retrieved-at">
              {tDash("retrievedAt", {
                time: new Date(data.retrievedAt).toLocaleString("de-DE"),
              })}
            </p>
          </>
        )}
      </MonthContent>
    </div>
  );
}
