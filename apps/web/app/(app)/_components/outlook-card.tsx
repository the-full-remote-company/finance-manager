"use client";

import { Card, Notice, OutlookChart } from "@finance/ui";
import { useTranslations } from "next-intl";
import { toMoney } from "../../../lib/dashboard-month.js";
import { formatBalance } from "../../../lib/format-balance.js";
import { formatMonthLong, formatMonthShort } from "../../../lib/format-month.js";
import { useOutlook, type Outlook } from "../../../lib/use-outlook.js";
import type { PlanningView } from "../../../lib/use-planning-month.js";

/** Neither income nor expenses in any of the twelve months. */
function isEmpty({ months }: Outlook): boolean {
  return months.every(
    ({ income, combinedTotal }) => income.minor === "0" && combinedTotal.minor === "0",
  );
}

/**
 * The next twelve months on the overview (feature 010, FR-013, FR-024 to
 * FR-030). It loads by itself: whatever happens to it, the month above and below
 * stays as it is. The chosen month is only highlighted.
 */
export function OutlookCard({ month, view }: { month: string; view: PlanningView }) {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const state = useOutlook(view);

  let notice: string | null = null;
  if (state.status === "loading") notice = tCommon("loading");
  else if (state.status === "unavailable") {
    notice = state.offline ? t("outlookOffline") : t("outlookUnavailable");
  } else if (isEmpty(state.figures)) notice = t("outlookEmpty");

  return (
    <div className="outlook-card">
      <Card title={t("outlookTitle")} note={t("outlookNote")}>
        <div className={state.status === "loading" ? "outlook-card__loading" : undefined}>
          <Notice text={notice} />
          {state.status === "ready" && notice === null ? (
            <OutlookChart
              months={state.figures.months.map((entry) => ({
                id: entry.month,
                name: formatMonthLong(entry.month),
                shortName: formatMonthShort(entry.month, "short"),
                initial: formatMonthShort(entry.month, "narrow"),
                income: toMoney(entry.income),
                combinedTotal: toMoney(entry.combinedTotal),
                remaining: toMoney(entry.remaining),
              }))}
              chosen={month}
              highest={state.figures.highestMonth}
              texts={{
                month: t("outlookMonth"),
                income: t("incomeTitle"),
                combinedTotal: t("outlookCombinedTotal"),
                remaining: t("remainingCardTitle"),
                shortfall: t("remainingNegative"),
                stripes: t("outlookStripes"),
                showList: t("outlookShowList"),
                range: (from, to) => t("outlookRange", { from, to }),
                highest: (name, amount) => t("outlookHighest", { month: name, amount }),
                description: (from, to, highest) =>
                  [t("outlookDescription", { from, to }), highest].filter(Boolean).join(" "),
              }}
              format={({ minor, currency }) => formatBalance(minor.toString(), currency)}
            />
          ) : null}
        </div>
      </Card>
    </div>
  );
}
