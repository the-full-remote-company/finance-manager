import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Summary } from "../src/Summary.js";

function summary(income: bigint, expenses: bigint, reserves: bigint): string {
  const eur = (minor: bigint) => ({ minor, currency: "EUR" });
  const remaining = income - expenses - reserves;
  return renderToStaticMarkup(
    <Summary
      income={{ label: "Einnahmen", value: eur(income) }}
      expenses={{ label: "Ausgaben", value: eur(expenses) }}
      reserves={{ label: "Rücklagen", value: eur(reserves) }}
      remaining={{ label: remaining < 0n ? "Fehlbetrag" : "Verfügbar", value: eur(remaining) }}
      format={({ minor, currency }) => `${minor.toString()} ${currency}`}
    />,
  );
}

const texts = (html: string) => html.split(/<[^>]+>/).filter((text) => text !== "");
const tones = (html: string) =>
  [...html.matchAll(/ui-share-bar__part ui-tone--(\w+)/g)].map(([, tone]) => tone);
const samples = (html: string) =>
  [...html.matchAll(/ui-summary__sample ui-tone--(\w+)/g)].map(([, tone]) => tone);

/** Feature 010, FR-010, FR-011, FR-019. */
describe("Summary", () => {
  it("says what is left first, then all four amounts with their names", () => {
    expect(texts(summary(1000n, 600n, 100n))).toEqual([
      "Verfügbar",
      "300 EUR",
      "Einnahmen",
      "1000 EUR",
      "Ausgaben",
      "600 EUR",
      "Rücklagen",
      "100 EUR",
      "Verfügbar",
      "300 EUR",
    ]);
  });

  it("divides the income, and every colour of the bar has its word", () => {
    const html = summary(1000n, 600n, 100n);
    expect(tones(html)).toEqual(["strong", "light", "rest"]);
    expect(samples(html)).toEqual(["strong", "light", "rest"]);
    expect(html).not.toContain("ui-summary--shortfall");
  });

  it("shows no rest if exactly nothing is left, which is no shortfall", () => {
    const html = summary(700n, 600n, 100n);
    expect(tones(html)).toEqual(["strong", "light"]);
    expect(html).not.toContain("ui-summary--shortfall");
  });

  it.each([
    ["a shortfall", 500n],
    ["no income", 0n],
  ])("with %s, the bar shows expenses and reserves only", (_, income) => {
    const html = summary(income, 600n, 200n);
    expect(tones(html)).toEqual(["strong", "light"]);
    expect(html).toContain("flex-grow:7500");
    expect(html).toContain("flex-grow:2500");
    expect(samples(html), "nothing stands for what is missing").toEqual(["strong", "light"]);
    expect(html).toContain("ui-summary--shortfall");
    expect(texts(html).slice(0, 2)).toEqual(["Fehlbetrag", `${String(income - 800n)} EUR`]);
  });

  it("has no bar in a month without anything, but all amounts", () => {
    const html = summary(0n, 0n, 0n);
    expect(html).not.toContain("ui-share-bar");
    expect(texts(html).filter((text) => text === "0 EUR")).toHaveLength(5);
  });

  it("names the amounts as pairs and uses no heading", () => {
    const html = summary(1000n, 600n, 100n);
    expect(html.match(/<dt>/g)).toHaveLength(4);
    expect(html.match(/<dd>/g)).toHaveLength(4);
    expect(html).not.toMatch(/<h\d/);
  });
});
