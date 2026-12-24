"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { trpc } from "./trpc/browser.js";
import {
  fileMonth,
  stateOf,
  type FiledMonths,
  type MonthEvent,
  type MonthState,
} from "./use-month-figures.js";
import type { PlanningView } from "./use-planning-month.js";

export type Outlook = Awaited<ReturnType<typeof trpc.dashboard.outlook.query>>;

/**
 * The next twelve months in the chosen view (feature 010, FR-030).
 *
 * Every answer is filed under the view it was requested for, by the same rules
 * as the figures of a month: a late answer for the other view cannot appear, and
 * choosing a view again after a failure tries again.
 */
export function useOutlook(view: PlanningView): MonthState<Outlook> {
  const [filed, setFiled] = useState<FiledMonths<Outlook>>(() => new Map());
  // The same entries, for decisions outside of rendering.
  const latest = useRef(filed);

  const file = useCallback((event: MonthEvent<Outlook>) => {
    latest.current = fileMonth(latest.current, event);
    setFiled(latest.current);
  }, []);

  useEffect(() => {
    file({ type: "selected", key: view });
    if (stateOf(latest.current, view).status === "ready") return;
    trpc.dashboard.outlook.query({ presentation: view }).then(
      (figures) => {
        file({ type: "answered", key: view, figures });
      },
      () => {
        file({ type: "failed", key: view, offline: !navigator.onLine });
      },
    );
  }, [view, file]);

  return stateOf(filed, view);
}
