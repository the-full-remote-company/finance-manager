import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MonthNav } from "../src/MonthNav.js";

const go = () => undefined;

function monthNav(onPrevious: (() => void) | null, onNext: (() => void) | null): string {
  return renderToStaticMarkup(
    <MonthNav
      label="Monatsnavigation"
      month="Dezember 2026"
      previousLabel="Vorheriger Monat"
      nextLabel="Nächster Monat"
      onPrevious={onPrevious}
      onNext={onNext}
    />,
  );
}

/** Feature 010, FR-014 and FR-005: the two arrows are the only icons without a word. */
describe("MonthNav", () => {
  it("is a named navigation with the month in words", () => {
    const html = monthNav(go, go);
    expect(html).toMatch(/^<nav [^>]*aria-label="Monatsnavigation"/);
    expect(html.replace(/<[^>]+>/g, "")).toBe("Dezember 2026");
  });

  it("gives both arrows a name and hides their drawing", () => {
    const html = monthNav(go, go);
    expect([...html.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map(([, name]) => name)).toEqual(
      ["Vorheriger Monat", "Nächster Monat"],
    );
    expect(html.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(2);
    expect(html).not.toContain("disabled");
  });

  it("disables an arrow at the end of the period", () => {
    expect(monthNav(null, go)).toMatch(/<button[^>]*Vorheriger Monat[^>]*disabled=""/);
    expect(monthNav(null, go).match(/disabled/g)).toHaveLength(1);
    expect(monthNav(go, null)).toMatch(/<button[^>]*Nächster Monat[^>]*disabled=""/);
    expect(monthNav(go, null).match(/disabled/g)).toHaveLength(1);
  });
});
