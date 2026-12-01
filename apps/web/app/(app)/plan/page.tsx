"use client";

import { Amount } from "@finance/ui";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { trpc } from "../../../lib/trpc/browser.js";
import { useRequireSession } from "../../../lib/use-require-session.js";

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
  income: { total: MoneyOut; lines: { commitmentId: string; name: string; categoryId: string; amount: MoneyOut }[] };
  expenseCategories: CategorySection[];
  expenseTotal: MoneyOut;
  reservesTotal: MoneyOut;
  reserveCategories: CategorySection[];
  combinedTotal: MoneyOut;
  remaining: MoneyOut;
  retrievedAt: string;
}

interface Horizon { firstMonth: string; lastMonth: string; currentMonth: string; }

const PRESENTATION_KEY = "finance.dashboard.presentation";

function addMonthString(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const total = y * 12 + (m - 1) + delta;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${String(ny).padStart(4, "0")}-${String(nm).padStart(2, "0")}`;
}

function formatMonthLong(month: string): string {
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(
    new Date(`${month}-01`),
  );
}

function formatPct(p: { numerator: string; denominator: string } | null): string | null {
  if (!p) return null;
  const n = Number(p.numerator), d = Number(p.denominator);
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return null;
  const pct = Math.min(100, (n / d) * 100);
  if (pct < 0.5) return null;
  return new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 0 }).format(pct / 100);
}

function formatKpi(minor: string, currency: string): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency", currency,
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(Math.abs(Number(minor)) / 100);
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
  const [data, setData] = useState<PlanMonth | null>(null);
  const [offline, setOffline] = useState(false);

  const cache = useRef(new Map<string, PlanMonth>());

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

  const load = useCallback((m: string, p: Presentation) => {
    const key = `${m}:${p}`;
    const cached = cache.current.get(key);
    if (cached) { setData(cached); setOffline(false); return; }
    trpc.dashboard.month.query({ month: m, presentation: p })
      .then((r) => { cache.current.set(key, r); setData(r); setOffline(false); })
      .catch(() => { setOffline(true); });
  }, []);

  useEffect(() => { if (month) load(month, presentation); }, [month, presentation, load]);

  // Prefetch neighbours (SC-006)
  useEffect(() => {
    if (!month || !horizon) return;
    const prev = addMonthString(month, -1);
    const next = addMonthString(month, 1);
    if (prev >= horizon.firstMonth)
      void trpc.dashboard.month.query({ month: prev, presentation })
        .then((r) => cache.current.set(`${prev}:${presentation}`, r))
        .catch(() => undefined);
    if (next <= horizon.lastMonth)
      void trpc.dashboard.month.query({ month: next, presentation })
        .then((r) => cache.current.set(`${next}:${presentation}`, r))
        .catch(() => undefined);
  }, [month, presentation, horizon]);

  function choosePresentation(p: Presentation) {
    setPresentation(p);
    window.localStorage.setItem(PRESENTATION_KEY, p);
  }

  function goToMonth(delta: number) {
    if (!month || !horizon) return;
    const next = addMonthString(month, delta);
    if (next < horizon.firstMonth || next > horizon.lastMonth) return;
    setMonth(next);
  }

  if (!ready || !horizon || !month) return null;

  const atFirst = month <= horizon.firstMonth;
  const atLast  = month >= horizon.lastMonth;
  const remainingNeg = data ? data.remaining.minor.startsWith("-") : false;

  function PlanLines({ lines, direction }: {
    lines: PlanLine[];
    direction: "income" | "expense";
  }) {
    return (
      <>
        {lines.map((line) => (
          <div className="pl-row" key={line.commitmentId}>
            <span className="pl-row__name">{line.name}</span>
            {presentation === "smoothed" && !line.isDue ? (
              <span className="pl-row__smoothed">{t("smoothedBadge")}</span>
            ) : null}
            <span className="pl-row__amount">
              <Amount
                value={{ minor: BigInt(line.amount.minor), currency: line.amount.currency }}
                direction={direction}
                directionLabel={direction === "income" ? tDash("directionIncome") : tDash("directionExpense")}
              />
            </span>
          </div>
        ))}
      </>
    );
  }

  function CategoryCard({ section, direction }: { section: CategorySection; direction: "income" | "expense" }) {
    const pct = formatPct(section.percentOfIncome);
    return (
      <div className="card" style={{ marginBottom: "0.75rem" }}>
        <div className="pl-section-header">
          <span className="pl-section-header__title">{section.name}</span>
          {pct ? <span className="pl-section-header__pct">{pct}</span> : null}
          <span className="pl-section-header__total">
            <Amount
              value={{ minor: BigInt(section.total.minor), currency: section.total.currency }}
              direction={direction}
              directionLabel={direction === "income" ? tDash("directionIncome") : tDash("directionExpense")}
            />
          </span>
        </div>
        <PlanLines lines={section.lines} direction={direction} />
      </div>
    );
  }

  return (
    <div>
      {/* ── Month navigator + presentation toggle ── */}
      <div className="dash-header">
        <nav className="month-nav" aria-label={tDash("monthNavLabel")} data-testid="month-nav">
          <button type="button" className="month-nav__btn" disabled={atFirst}
            onClick={() => { goToMonth(-1); }} aria-label={tDash("monthPrev")}>‹</button>
          <span className="month-nav__label" data-testid="month-label">
            {formatMonthLong(month)}
          </span>
          <button type="button" className="month-nav__btn" disabled={atLast}
            onClick={() => { goToMonth(1); }} aria-label={tDash("monthNext")}>›</button>
        </nav>

        <div className="seg" role="group" aria-label={tDash("presentationLabel")}>
          <button type="button" aria-pressed={presentation === "cash"}
            onClick={() => { choosePresentation("cash"); }}>
            {tDash("presentationCash")}
          </button>
          <button type="button" aria-pressed={presentation === "smoothed"}
            onClick={() => { choosePresentation("smoothed"); }}>
            {tDash("presentationSmoothed")}
          </button>
        </div>
      </div>

      {presentation === "smoothed" ? (
        <p className="presentation-hint">{tDash("presentationSmoothedHint")}</p>
      ) : null}
      {atFirst  ? <p className="status-banner" role="status">{tDash("horizonBoundaryFirst")}</p> : null}
      {atLast   ? <p className="status-banner" role="status">{tDash("horizonBoundaryLast")}</p>  : null}
      {offline  ? <p className="status-banner" role="status">{tDash("notAvailableOffline")}</p>   : null}

      {data ? (
        <>
          {/* ── KPI summary ── */}
          <div className="kpi-row">
            <div className="kpi-card">
              <div className="kpi-card__label">{tDash("incomeTitle")}</div>
              <div className="kpi-card__value">{formatKpi(data.income.total.minor, data.currency)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-card__label">{tDash("expensesTitle")}</div>
              <div className="kpi-card__value">{formatKpi(data.combinedTotal.minor, data.currency)}</div>
            </div>
            <div className={`kpi-card ${remainingNeg ? "kpi-card--negative" : "kpi-card--positive"}`}>
              <div className="kpi-card__label">{tDash("remainingCardTitle")}</div>
              <div className="kpi-card__value">{formatKpi(data.remaining.minor, data.currency)}</div>
            </div>
          </div>

          {/* ── Income — all lines ── */}
          {data.income.lines.length > 0 ? (
            <div className="card" style={{ marginBottom: "0.75rem" }}>
              <div className="pl-section-header">
                <span className="pl-section-header__title">{t("incomeSection")}</span>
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
                  <span className="pl-row__name">{line.name}</span>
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
      ) : null}
    </div>
  );
}
