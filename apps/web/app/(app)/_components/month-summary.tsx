"use client";

import { Card, Summary } from "@finance/ui";
import { useTranslations } from "next-intl";
import { toMoney, type DashboardMonth } from "../../../lib/dashboard-month.js";
import { formatBalance, isShortfall } from "../../../lib/format-balance.js";

/** The one summary of a month, on the overview and the plan (feature 010, FR-010). */
export function MonthSummary({ figures }: { figures: DashboardMonth }) {
  const t = useTranslations("dashboard");
  const shortfall = isShortfall(figures.remaining.minor);

  return (
    <Card>
      <Summary
        income={{ label: t("incomeTitle"), value: toMoney(figures.income.total) }}
        expenses={{ label: t("expensesTitle"), value: toMoney(figures.expenseTotal) }}
        reserves={{ label: t("reservesTitle"), value: toMoney(figures.reservesTotal) }}
        remaining={{
          label: shortfall ? t("remainingNegative") : t("remainingCardTitle"),
          value: toMoney(figures.remaining),
        }}
        format={({ minor, currency }) => formatBalance(minor.toString(), currency)}
      />
    </Card>
  );
}
