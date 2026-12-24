"use client";

import { Amount, Card, ListRow, Name } from "@finance/ui";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { toMoney, type DashboardMonth, type MoneyOut } from "../../../lib/dashboard-month.js";
import { trpc } from "../../../lib/trpc/browser.js";
import { useMonthFigures } from "../../../lib/use-month-figures.js";
import { usePlanningMonth, usePlanningView } from "../../../lib/use-planning-month.js";
import { useRequireSession } from "../../../lib/use-require-session.js";
import { MonthContent } from "../_components/month-content.js";
import { MonthHeader } from "../_components/month-header.js";
import { MonthSummary } from "../_components/month-summary.js";

type Percent = DashboardMonth["expenseCategories"][number]["percentOfIncome"];

function formatPct(p: Percent): string | null {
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

  const planning = usePlanningMonth(ready);
  const [view, chooseView] = usePlanningView();
  const { month, horizon } = planning;

  const load = useCallback(
    (target: string): Promise<DashboardMonth> =>
      trpc.dashboard.month.query({ month: target, presentation: view }),
    [view],
  );
  const figures = useMonthFigures({ month, view, horizon, load });

  if (!ready || !horizon || !month) return null;

  const amount = (value: MoneyOut, direction: "income" | "expense") => (
    <Amount
      value={toMoney(value)}
      direction={direction}
      directionLabel={direction === "income" ? tDash("directionIncome") : tDash("directionExpense")}
    />
  );
  const cardTitle = (name: string) => <Name text={name} className="" />;

  return (
    <div>
      <MonthHeader
        title={t("title")}
        month={month}
        planning={planning}
        view={view}
        onChooseView={chooseView}
      />

      <MonthContent state={figures}>
        {(data) => (
          <>
            <MonthSummary figures={data} />

            {/* ── Income — all lines ── */}
            {data.income.lines.length > 0 ? (
              <Card
                flush
                title={cardTitle(t("incomeSection"))}
                total={amount(data.income.total, "income")}
              >
                {data.income.lines.map((line) => (
                  <ListRow
                    key={line.commitmentId}
                    name={line.name}
                    amount={amount(line.amount, "income")}
                  />
                ))}
              </Card>
            ) : null}

            {/* ── Expenses, then reserves: one card per category, every line ── */}
            {[
              ...data.expenseCategories.map((category) => ({ category, group: "expense" })),
              ...data.reserveCategories.map((category) => ({ category, group: "reserve" })),
            ].map(({ category, group }) => (
              <Card
                // A category can hold both, and then has a card for each.
                key={`${group}-${category.categoryId}`}
                flush
                title={cardTitle(category.name)}
                detail={formatPct(category.percentOfIncome)}
                total={amount(category.total, "expense")}
              >
                {category.lines.map((line) => (
                  <ListRow
                    key={line.commitmentId}
                    name={line.name}
                    detail={view === "smoothed" && !line.isDue ? t("smoothedBadge") : null}
                    amount={amount(line.amount, "expense")}
                  />
                ))}
              </Card>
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
