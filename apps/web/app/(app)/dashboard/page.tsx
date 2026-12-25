"use client";

import { Amount, Card, ListRow, ShareBar } from "@finance/ui";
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
import { OutlookCard } from "../_components/outlook-card.js";

type Percent = DashboardMonth["expenseCategories"][number]["percentOfIncome"];

/** Formats a percentage for display next to a category row ("43 %"). */
function formatPct(percent: Percent): string | null {
  if (!percent) return null;
  const share = Number(percent.numerator) / Number(percent.denominator);
  if (!Number.isFinite(share) || share <= 0) return null;
  return new Intl.NumberFormat("de-DE", {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(Math.min(1, share));
}

export default function DashboardPage() {
  const ready = useRequireSession();
  const t = useTranslations("dashboard");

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

  const expense = (value: MoneyOut) => (
    <Amount value={toMoney(value)} direction="expense" directionLabel={t("directionExpense")} />
  );
  /** The total beside the title of a card. What it is needs no word on screen. */
  const total = (value: MoneyOut) => (
    <>
      <span className="sr-only">{t("totalRow")} </span>
      {expense(value)}
    </>
  );

  return (
    <div>
      <MonthHeader
        title={t("title")}
        month={month}
        planning={planning}
        view={view}
        onChooseView={chooseView}
      />

      <MonthContent state={figures}>{(data) => <MonthSummary figures={data} />}</MonthContent>

      <OutlookCard month={month} view={view} />

      <MonthContent state={figures} silent>
        {(data) => (
          <>
            <Card
              title={t("expensesByCategoryTitle")}
              total={data.expenseCategories.length === 0 ? undefined : total(data.expenseTotal)}
            >
              {data.expenseCategories.length === 0 ? (
                <p>{t("expensesEmpty")}</p>
              ) : (
                data.expenseCategories.map((category) => {
                  const percent = category.percentOfIncome;
                  return (
                    <ListRow
                      key={category.categoryId}
                      name={category.name}
                      detail={formatPct(percent)}
                      amount={expense(category.total)}
                    >
                      {percent === null || percent.numerator === "0" ? null : (
                        <ShareBar
                          size="small"
                          whole={BigInt(percent.denominator)}
                          parts={[
                            { id: "category", value: BigInt(percent.numerator), tone: "strong" },
                          ]}
                        />
                      )}
                    </ListRow>
                  );
                })
              )}
            </Card>

            {data.reserveCategories.length > 0 ? (
              <Card title={t("reservesCardTitle")} total={total(data.reservesTotal)}>
                {data.reserveCategories.map((category) => (
                  <ListRow
                    key={category.categoryId}
                    name={category.name}
                    // T118: a reserve is status, not money direction, so the
                    // mark has neither --gain nor --loss (Article V).
                    detail={<span className="pill">{t("reservePillLabel")}</span>}
                    amount={expense(category.total)}
                  />
                ))}
              </Card>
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
