"use client";

import { MonthNav, Notice, PageHeader, ViewSwitch } from "@finance/ui";
import { useTranslations } from "next-intl";
import { formatMonthLong } from "../../../lib/format-month.js";
import type { PlanningMonth, PlanningView } from "../../../lib/use-planning-month.js";

/** Title, month and view of the overview and the plan (feature 010, FR-014). */
export function MonthHeader({
  title,
  month,
  planning,
  view,
  onChooseView,
}: {
  title: string;
  month: string;
  planning: PlanningMonth;
  view: PlanningView;
  onChooseView: (view: PlanningView) => void;
}) {
  const t = useTranslations("dashboard");

  return (
    <>
      <PageHeader
        title={title}
        actions={
          <>
            <MonthNav
              label={t("monthNavLabel")}
              month={formatMonthLong(month)}
              previousLabel={t("monthPrev")}
              nextLabel={t("monthNext")}
              onPrevious={planning.goToPrevious}
              onNext={planning.goToNext}
            />
            <ViewSwitch
              label={t("presentationLabel")}
              views={[
                { value: "cash", label: t("presentationCash") },
                { value: "smoothed", label: t("presentationSmoothed") },
              ]}
              chosen={view}
              onChoose={onChooseView}
            />
          </>
        }
      />
      {view === "smoothed" ? (
        <p className="presentation-hint">{t("presentationSmoothedHint")}</p>
      ) : null}
      <Notice text={planning.goToPrevious === null ? t("horizonBoundaryFirst") : null} />
      <Notice text={planning.goToNext === null ? t("horizonBoundaryLast") : null} />
    </>
  );
}
