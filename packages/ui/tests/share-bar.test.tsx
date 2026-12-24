import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShareBar, type SharePart } from "../src/ShareBar.js";

/** Tone and length of every part, in the order of the bar. */
function drawn(whole: bigint, values: readonly bigint[]): [tone: string, length: number][] {
  const parts: SharePart[] = values.map((value, index) => ({
    id: String(index),
    value,
    tone: index === 0 ? "strong" : "light",
  }));
  const html = renderToStaticMarkup(<ShareBar whole={whole} parts={parts} />);
  return [...html.matchAll(/ui-tone--(\w+)" style="flex-grow:([^"]+)"/g)].map(
    ([, tone = "", length = ""]) => [tone, Number(length)],
  );
}

const lengthOf = (parts: [string, number][]) => parts.reduce((sum, [, length]) => sum + length, 0);

/** Feature 010, FR-010, FR-011 and research R6. The whole is 10,000. */
describe("ShareBar", () => {
  it("shows each part and the rest", () => {
    expect(drawn(400_000n, [200_000n, 100_000n])).toEqual([
      ["strong", 5000],
      ["light", 2500],
      ["rest", 2500],
    ]);
  });

  it("has no rest if nothing is left", () => {
    expect(drawn(300_000n, [200_000n, 100_000n]).map(([tone]) => tone)).toEqual([
      "strong",
      "light",
    ]);
  });

  it("never exceeds the whole", () => {
    expect(drawn(100n, [250n, 50n])).toEqual([["strong", 10_000]]);
    expect(drawn(100n, [80n, 50n])).toEqual([
      ["strong", 8000],
      ["light", 2000],
    ]);
    for (const values of [
      [1n, 1n],
      [33n, 33n],
      [99n, 5n],
    ]) {
      expect(lengthOf(drawn(99n, values))).toBeLessThanOrEqual(10_000);
    }
  });

  it("keeps a share that is too small to be seen", () => {
    expect(drawn(999_999_999n, [1n])).toEqual([
      ["strong", 0],
      ["rest", 9999],
    ]);
  });

  it("leaves out a part without an amount", () => {
    expect(drawn(100n, [0n, 40n])).toEqual([
      ["light", 4000],
      ["rest", 6000],
    ]);
  });

  it("is exact for the largest amounts", () => {
    const largest = 9_223_372_036_854_775_807n;
    expect(drawn(largest, [largest])).toEqual([["strong", 10_000]]);
    expect(drawn(largest, [largest / 2n, 0n])).toEqual([
      ["strong", 4999],
      ["rest", 5000],
    ]);
  });

  it("is not there without a whole", () => {
    expect(renderToStaticMarkup(<ShareBar whole={0n} parts={[]} />)).toBe("");
  });

  it("is hidden from screen readers and contains no text", () => {
    const html = renderToStaticMarkup(
      <ShareBar whole={100n} parts={[{ id: "a", value: 40n, tone: "light" }]} size="small" />,
    );
    expect(html).toMatch(/^<div class="ui-share-bar ui-share-bar--small" aria-hidden="true">/);
    expect(html.replace(/<[^>]+>/g, "")).toBe("");
  });
});
