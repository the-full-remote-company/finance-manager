import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  OutlookChart,
  roomForAmounts,
  type AmountBox,
  type OutlookChartMonth,
} from "../src/OutlookChart.js";

const NAMES = ["Dez", "Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov"];
const eur = (minor: bigint) => ({ minor, currency: "EUR" });

/** Twelve months from "Dez" on, with the same income or one for each. */
function months(spent: readonly bigint[], income: bigint | readonly bigint[]): OutlookChartMonth[] {
  return NAMES.map((shortName, index) => {
    const earned = typeof income === "bigint" ? income : (income[index] ?? 0n);
    const cost = spent[index] ?? 0n;
    return {
      id: shortName,
      name: `${shortName} lang`,
      shortName,
      initial: shortName.slice(0, 1),
      income: eur(earned),
      combinedTotal: eur(cost),
      remaining: eur(earned - cost),
    };
  });
}

function chart(data: OutlookChartMonth[], highest: string | null, chosen = "Dez"): string {
  return renderToStaticMarkup(
    <OutlookChart
      months={data}
      chosen={chosen}
      highest={highest}
      texts={{
        month: "Monat",
        income: "Einnahmen",
        combinedTotal: "Ausgaben und Rücklagen",
        remaining: "Verfügbar",
        shortfall: "Fehlbetrag",
        stripes: "Gestreift heißt Fehlbetrag.",
        showList: "Als Liste zeigen",
        range: (from, to) => `${from} bis ${to}`,
        highest: (month, amount) => `Teuerster Monat: ${month} mit ${amount}`,
        description: (from, to, sentence) => `${from} bis ${to}. ${sentence ?? "Alle gleich."}`,
      }}
      format={({ minor }) => `${minor.toString()} Cent`}
    />,
  );
}

const same = (minor: bigint) => Array<bigint>(12).fill(minor);
const text = (html: string) => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
/** The class and the height of every bar. */
const bars = (html: string) =>
  [...html.matchAll(/class="ui-outlook__bar ([^"]+)" style="height:([^"]+)"/g)].map(
    ([, look = "", height = ""]) => [look, height],
  );
const lines = (html: string) =>
  [...html.matchAll(/class="ui-outlook__income" style="bottom:([^"]+)"/g)].map(([, at]) => at);
const amounts = (html: string) =>
  [...html.matchAll(/class="ui-outlook__amount[^>]*>([^<]*)</g)].map(([, amount]) => amount);
const legend = (html: string) =>
  /class="ui-outlook__legend">.*?<\/span>([^<]*(?:<!-- -->[^<]*)*)<\/p>/
    .exec(html)?.[1]
    ?.replaceAll("<!-- -->", "");
const rows = (html: string) =>
  [...html.matchAll(/<tr role="row">(<td.*?)<\/tr>/g)].map(([, row = ""]) => text(row));

/** Feature 010, FR-024 to FR-029 and research R5. */
describe("OutlookChart", () => {
  it("has a bar and a name for each month, as high as its share of the largest amount", () => {
    const spent = [100_000n, 50_000n, 200_000n, ...Array<bigint>(9).fill(100_000n)];
    const html = chart(months(spent, 400_000n), "Feb");
    expect(bars(html)).toEqual([
      ["ui-tone--strong", "25%"],
      ["ui-tone--light", "12.5%"],
      ["ui-tone--light", "50%"],
      ...Array<string[]>(9).fill(["ui-tone--light", "25%"]),
    ]);
    expect(lines(html)).toEqual(Array(12).fill("100%"));
    for (const name of NAMES) {
      expect(html).toContain(`<span class="ui-outlook__short">${name}</span>`);
    }
  });

  it("highlights the chosen month by its bar and its name, or none at all", () => {
    const data = months(same(100_000n), 300_000n);
    const april = chart(data, null, "Apr");
    expect(bars(april).findIndex(([look]) => look === "ui-tone--strong")).toBe(4);
    expect(april).toMatch(/ui-outlook__name ui-outlook--chosen"><span[^>]*>A<\/span>/);
    const earlier = chart(data, null, "2025-12");
    expect(bars(earlier).every(([look]) => look === "ui-tone--light")).toBe(true);
    expect(earlier).not.toContain("ui-outlook--chosen");
  });

  it("follows an income that changes, and names its range", () => {
    const income = [...Array<bigint>(6).fill(300_000n), ...Array<bigint>(6).fill(400_000n)];
    const html = chart(months(same(100_000n), income), null);
    expect(lines(html)).toEqual([
      ...Array<string>(6).fill("75%"),
      ...Array<string>(6).fill("100%"),
    ]);
    expect(legend(html)).toBe("Einnahmen 3.000 bis 4.000");
    expect(legend(chart(months(same(100_000n), 387_050n), null))).toBe("Einnahmen 3.871");
  });

  it("marks a shortfall with stripes, explains them in words, and says so in the list", () => {
    const html = chart(months([500_000n, ...same(100_000n)], 300_000n), "Dez");
    expect(bars(html).filter(([look]) => look?.includes("shortfall"))).toEqual([
      ["ui-tone--strong ui-outlook__bar--shortfall", "100%"],
    ]);
    expect(html).toContain("Gestreift heißt Fehlbetrag.");
    expect(rows(html).filter((row) => row.includes("Fehlbetrag"))).toEqual([rows(html)[0]]);

    const enough = chart(months(same(300_000n), 300_000n), null);
    expect(enough).not.toMatch(/shortfall|Gestreift|Fehlbetrag/);
  });

  it("keeps one very expensive month and all others in proportion", () => {
    const largest = 9_223_372_036_854_775_807n;
    const html = chart(months([1n, largest], 300_000n), "Jan");
    expect(bars(html)).toEqual([
      ["ui-tone--strong", "0%"],
      ["ui-tone--light ui-outlook__bar--shortfall", "100%"],
    ]);
    expect(lines(html)).toEqual(Array(12).fill("0%"));
  });

  it("needs no income, and nothing at all does not break it", () => {
    expect(bars(chart(months(same(90_000n), 0n), null)).map(([, height]) => height)).toEqual(
      Array(12).fill("100%"),
    );
    expect(bars(chart(months([], 0n), null))).toEqual([]);
  });

  it("names the most expensive month with its exact amount, for the eye and the ear", () => {
    const html = chart(months([100_000n, 256_309n, 256_309n], 300_000n), "Jan");
    const sentence = "Teuerster Monat: Jan lang mit 256309 Cent";
    expect(html).toContain(`<p class="ui-outlook__sentence">${sentence}</p>`);
    expect(html).toContain(`role="img" aria-label="Dez lang bis Nov lang. ${sentence}"`);
    expect(html.match(/ui-outlook__amount[^"]*ui-outlook--highest/g)).toHaveLength(1);
  });

  it("has no such sentence if all are equal", () => {
    const html = chart(months(same(100_000n), 300_000n), null);
    expect(html).not.toContain("Teuerster Monat");
    expect(html).toContain('aria-label="Dez lang bis Nov lang. Alle gleich."');
  });

  it("rounds to whole euros above the bars only", () => {
    const html = chart(months([219_337n, 183_750n, 99_949n, 99_950n], 387_050n), "Dez");
    expect(amounts(html).slice(0, 5)).toEqual(["2.193", "1.838", "999", "1.000", "0"]);
    expect(rows(html)[0]).toContain("219337 Cent");
  });

  it("has a closed list with every exact amount, as a table with named columns", () => {
    const html = chart(months(same(100_000n), 300_000n), null);
    expect(html).toMatch(/<details class="ui-outlook__list"><summary>Als Liste zeigen/);
    expect([...html.matchAll(/<th [^>]*>([^<]*)/g)].map(([, head]) => head)).toEqual([
      "Monat",
      "Einnahmen",
      "Ausgaben und Rücklagen",
      "Verfügbar",
    ]);
    expect(rows(html)).toHaveLength(12);
    expect(rows(html)[1]).toBe(
      "|Jan lang|Einnahmen|300000 Cent|Ausgaben und Rücklagen|100000 Cent|Verfügbar|200000 Cent|",
    );
  });
});

/** FR-029. Every amount is 30 pixels wide and 16 high. */
describe("roomForAmounts", () => {
  const box = (left: number, top = 0): AmountBox => ({
    left,
    right: left + 30,
    top,
    bottom: top + 16,
  });
  const wide = [box(0), box(50), box(100)];
  const narrow = [box(0), box(20, 40), box(40)];

  it("shows all amounts if each has room beside the next one", () => {
    expect(roomForAmounts(wide, wide[0], wide[1])).toBe("all");
  });

  it("shows two if not all have room, whatever the height of their neighbours", () => {
    expect(roomForAmounts(narrow, narrow[0], narrow[2])).toBe("two");
    expect(roomForAmounts(narrow, narrow[0], narrow[1])).toBe("two");
  });

  it("shows only the most expensive month if both would overlap", () => {
    expect(roomForAmounts([box(0), box(20, 10), box(40)], box(0), box(20, 10))).toBe("one");
  });

  it("has no conflict if there is only one of the two, or both are the same month", () => {
    expect(roomForAmounts(narrow, undefined, narrow[1])).toBe("two");
    expect(roomForAmounts(narrow, narrow[1], undefined)).toBe("two");
    expect(roomForAmounts(narrow, narrow[1], narrow[1])).toBe("two");
  });
});
