"use client";

import { useEffect, useState } from "react";
import { trpc } from "./trpc/browser.js";
import { monthBeside, type Horizon } from "./use-month-figures.js";

/**
 * Which month and which view a page shows (feature 010, FR-014, research R10).
 * What the figures of that month are is the business of `use-month-figures.ts`.
 */

export interface PlanningMonth {
  /** `null` until the server has said which months can be planned. */
  readonly horizon: Horizon | null;
  readonly month: string | null;
  /** Goes to the month before or after, `null` where the period ends. */
  readonly goToPrevious: (() => void) | null;
  readonly goToNext: (() => void) | null;
}

/** Starts with the current month, once `ready` says that someone is signed in. */
export function usePlanningMonth(ready: boolean): PlanningMonth {
  const [horizon, setHorizon] = useState<Horizon | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    void trpc.dashboard.horizon.query().then((result) => {
      setHorizon(result);
      setMonth((current) => current ?? result.currentMonth);
    });
  }, [ready]);

  const stepTo = (delta: number) => {
    if (month === null || horizon === null) return null;
    const target = monthBeside(month, delta, horizon);
    if (target === null) return null;
    return () => {
      setMonth(target);
    };
  };

  return { horizon, month, goToPrevious: stepTo(-1), goToNext: stepTo(1) };
}

export type PlanningView = "cash" | "smoothed";

const VIEW_STORAGE_KEY = "finance.dashboard.presentation";

/** The view of overview and plan, which this browser remembers for both. */
export function usePlanningView(): [PlanningView, (view: PlanningView) => void] {
  const [view, setView] = useState<PlanningView>("cash");

  useEffect(() => {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (stored === "cash" || stored === "smoothed") setView(stored);
  }, []);

  const choose = (next: PlanningView) => {
    setView(next);
    window.localStorage.setItem(VIEW_STORAGE_KEY, next);
  };

  return [view, choose];
}
