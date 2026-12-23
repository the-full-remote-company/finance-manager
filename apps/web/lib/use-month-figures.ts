"use client";

import { addMonths, formatMonth, parseMonth } from "@finance/core/time";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The figures of the selected month for the dashboard, the plan and the
 * transfers page (feature 006, FR-001 to FR-005).
 *
 * Every answer is filed under the month and view it was requested for, and a
 * page only reads the entry of its current selection. There is no "latest
 * answer", so the order in which answers arrive cannot matter.
 *
 * The rules are pure functions, so that every order can be tested without a
 * browser (specs/006-repair-main/data-model.md).
 */

export interface Horizon {
  readonly firstMonth: string;
  readonly lastMonth: string;
  readonly currentMonth: string;
}

type Entry<T> =
  | { readonly status: "ready"; readonly figures: T }
  | { readonly status: "unavailable"; readonly offline: boolean };

export type MonthState<T> = Entry<T> | { readonly status: "loading" };
export type FiledMonths<T> = ReadonlyMap<string, Entry<T>>;

export type MonthEvent<T> =
  | { readonly type: "selected"; readonly key: string }
  | { readonly type: "answered"; readonly key: string; readonly figures: T }
  /** Only for a month the user selected, never for one loaded in advance. */
  | { readonly type: "failed"; readonly key: string; readonly offline: boolean };

export function keyOf(month: string, view?: string): string {
  return view === undefined ? month : `${month}:${view}`;
}

export function fileMonth<T>(filed: FiledMonths<T>, event: MonthEvent<T>): FiledMonths<T> {
  const before = filed.get(event.key);
  const after = new Map(filed);

  switch (event.type) {
    case "answered":
      return after.set(event.key, { status: "ready", figures: event.figures });
    case "failed":
      // Figures of the right month are worth more than the news of a failure.
      if (before?.status === "ready") return filed;
      return after.set(event.key, { status: "unavailable", offline: event.offline });
    case "selected":
      // Selecting the month again is how the user asks for another attempt.
      if (before?.status !== "unavailable") return filed;
      after.delete(event.key);
      return after;
  }
}

export function stateOf<T>(filed: FiledMonths<T>, key: string): MonthState<T> {
  return filed.get(key) ?? { status: "loading" };
}

/** The month `delta` months away, or `null` outside the planning period. */
export function monthBeside(month: string, delta: number, horizon: Horizon): string | null {
  const beside = formatMonth(addMonths(parseMonth(month), delta));
  return beside < horizon.firstMonth || beside > horizon.lastMonth ? null : beside;
}

interface MonthRequest<T> {
  /** The selection. `null` until the planning period is known. */
  readonly month: string | null;
  readonly view?: string;
  readonly horizon: Horizon | null;
  /** Must keep its identity while the view stays the same. */
  readonly load: (month: string) => Promise<T>;
}

export function useMonthFigures<T>({ month, view, horizon, load }: MonthRequest<T>): MonthState<T> {
  const [filed, setFiled] = useState<FiledMonths<T>>(() => new Map());
  // The same entries, for decisions outside of rendering.
  const latest = useRef(filed);

  const file = useCallback((event: MonthEvent<T>) => {
    latest.current = fileMonth(latest.current, event);
    setFiled(latest.current);
  }, []);

  useEffect(() => {
    if (month === null || horizon === null) return;

    const key = keyOf(month, view);
    file({ type: "selected", key });
    if (stateOf(latest.current, key).status !== "ready") {
      load(month).then(
        (figures) => {
          file({ type: "answered", key, figures });
        },
        () => {
          // "Offline" is reliable, "online" is not: without this certainty
          // the page only says that the month could not be loaded.
          file({ type: "failed", key, offline: !navigator.onLine });
        },
      );
    }

    // The neighbours are loaded in advance, so that the next step is instant
    // (feature 001, SC-006). Their failure is nobody's concern until then.
    for (const delta of [-1, 1]) {
      const beside = monthBeside(month, delta, horizon);
      if (beside === null) continue;
      load(beside).then(
        (figures) => {
          file({ type: "answered", key: keyOf(beside, view), figures });
        },
        () => undefined,
      );
    }
  }, [month, view, horizon, load, file]);

  return month === null ? { status: "loading" } : stateOf(filed, keyOf(month, view));
}
