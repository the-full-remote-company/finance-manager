import { describe, expect, it } from "vitest";
import {
  fileMonth,
  keyOf,
  monthBeside,
  stateOf,
  type FiledMonths,
  type MonthEvent,
} from "../../lib/use-month-figures.js";

/**
 * Feature 006: the filing rules behind the dashboard, the plan and the
 * transfers page. Every row of the event table in
 * specs/006-repair-main/data-model.md has its own test, and SC-001 is checked
 * for every order in which three months can answer.
 */

const NOVEMBER = keyOf("2026-11");
const DECEMBER = keyOf("2026-12");
const JANUARY = keyOf("2027-01");

const answered = (key: string, figures = `figures of ${key}`): MonthEvent<string> => ({
  type: "answered",
  key,
  figures,
});
const failed = (key: string, offline = false): MonthEvent<string> => ({
  type: "failed",
  key,
  offline,
});
const selected = (key: string): MonthEvent<string> => ({ type: "selected", key });

function file(...events: MonthEvent<string>[]): FiledMonths<string> {
  return events.reduce<FiledMonths<string>>(fileMonth, new Map());
}

describe("filing the answers for a month (feature 006)", () => {
  it("a month without an entry is loading", () => {
    expect(stateOf(file(answered(JANUARY)), DECEMBER)).toEqual({ status: "loading" });
  });

  it("an answer makes its own month ready, and no other", () => {
    const filed = file(answered(DECEMBER));
    expect(stateOf(filed, DECEMBER)).toEqual({
      status: "ready",
      figures: `figures of ${DECEMBER}`,
    });
    expect(stateOf(filed, JANUARY)).toEqual({ status: "loading" });
  });

  it("an answer replaces a failure of the same month", () => {
    expect(stateOf(file(failed(DECEMBER), answered(DECEMBER)), DECEMBER).status).toBe("ready");
  });

  it("a newer answer replaces the older one of the same month", () => {
    const filed = file(answered(DECEMBER, "old"), answered(JANUARY), answered(DECEMBER, "new"));
    expect(stateOf(filed, DECEMBER)).toEqual({ status: "ready", figures: "new" });
    expect(stateOf(filed, JANUARY).status).toBe("ready");
  });

  it.each([true, false])("a failure makes a month unavailable (offline: %s)", (offline) => {
    const filed = file(failed(DECEMBER, offline));
    expect(stateOf(filed, DECEMBER)).toEqual({ status: "unavailable", offline });
    expect(stateOf(filed, JANUARY)).toEqual({ status: "loading" });
  });

  it("a failure never replaces figures", () => {
    const filed = file(answered(DECEMBER), answered(JANUARY), failed(DECEMBER));
    expect(stateOf(filed, DECEMBER)).toEqual({
      status: "ready",
      figures: `figures of ${DECEMBER}`,
    });
  });

  it("selecting an unavailable month makes it loading again", () => {
    const filed = file(failed(DECEMBER), failed(JANUARY), selected(DECEMBER));
    expect(stateOf(filed, DECEMBER)).toEqual({ status: "loading" });
    expect(stateOf(filed, JANUARY).status).toBe("unavailable");
  });

  it("selecting a month that is ready keeps its figures", () => {
    const filed = file(answered(DECEMBER), answered(JANUARY), selected(DECEMBER));
    expect(stateOf(filed, DECEMBER)).toEqual({
      status: "ready",
      figures: `figures of ${DECEMBER}`,
    });
  });

  it("the two views of a month are filed apart", () => {
    const cash = keyOf("2026-12", "cash");
    const smoothed = keyOf("2026-12", "smoothed");
    const filed = file(answered(cash, "cash"), answered(smoothed, "smoothed"));
    expect(stateOf(filed, cash)).toEqual({ status: "ready", figures: "cash" });
    expect(stateOf(filed, smoothed)).toEqual({ status: "ready", figures: "smoothed" });
  });

  it("does not change what was filed before", () => {
    const before = file(answered(DECEMBER));
    fileMonth(before, answered(JANUARY));
    expect([...before.keys()]).toHaveLength(1);
    expect(stateOf(before, JANUARY)).toEqual({ status: "loading" });
  });
});

describe("SC-001: the order of the answers does not matter", () => {
  const orders = [
    [NOVEMBER, DECEMBER, JANUARY],
    [NOVEMBER, JANUARY, DECEMBER],
    [DECEMBER, NOVEMBER, JANUARY],
    [DECEMBER, JANUARY, NOVEMBER],
    [JANUARY, NOVEMBER, DECEMBER],
    [JANUARY, DECEMBER, NOVEMBER],
  ];

  it.each(orders)("%s, then %s, then %s", (...order) => {
    const events = [selected(DECEMBER), ...order.map((key) => answered(key))];
    events.forEach((_, index) => {
      const state = stateOf(file(...events.slice(0, index + 1)), DECEMBER);
      const hasAnswered = order.slice(0, index).includes(DECEMBER);
      expect(state).toEqual(
        hasAnswered
          ? { status: "ready", figures: `figures of ${DECEMBER}` }
          : { status: "loading" },
      );
    });
  });
});

describe("moving within the planning period", () => {
  const horizon = { firstMonth: "2025-12", lastMonth: "2027-11", currentMonth: "2026-12" };

  it.each([
    ["2026-12", 1, "2027-01"],
    ["2027-01", -1, "2026-12"],
    ["2027-10", 1, "2027-11"],
  ])("%s and %i gives %s", (month, delta, expected) => {
    expect(monthBeside(month, delta, horizon)).toBe(expected);
  });

  it.each([
    ["2027-11", 1],
    ["2025-12", -1],
  ])("stops at the edge: %s and %i", (month, delta) => {
    expect(monthBeside(month, delta, horizon)).toBeNull();
  });
});
