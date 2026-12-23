"use client";

import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { MonthState } from "../../../lib/use-month-figures.js";

/**
 * Shows the figures of the selected month, or says why there are none
 * (feature 006, contracts/month-display.md).
 *
 * The status region is always in the page: screen readers do not reliably
 * announce a region that appears together with its text.
 */
export function MonthContent<T>({
  state,
  children,
}: {
  state: MonthState<T>;
  children: (figures: T) => ReactNode;
}) {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");

  const area = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);

  // While a month is loading, the area keeps the height it had. Otherwise the
  // page would get shorter and the browser would move the scroll position. Set
  // before the browser paints, and the status line is part of the area, so
  // nothing below it moves either.
  useLayoutEffect(() => {
    const element = area.current;
    if (element === null) return;
    element.style.minHeight = state.status === "loading" ? `${String(lastHeight.current)}px` : "";
    if (state.status === "ready") lastHeight.current = element.offsetHeight;
  }, [state]);

  let notice: string | null = null;
  if (state.status === "loading") notice = tCommon("loading");
  if (state.status === "unavailable") {
    notice = state.offline ? t("notAvailableOffline") : t("monthUnavailable");
  }

  return (
    <div ref={area}>
      <div role="status">{notice === null ? null : <p className="status-banner">{notice}</p>}</div>
      {state.status === "ready" ? children(state.figures) : null}
    </div>
  );
}
