import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Name } from "../src/Name.js";

/**
 * What `Name` gives before anything is measured, which is also all that a
 * computer ever gets (feature 007, contracts/layout.md). What happens when a
 * name does not fit needs a browser: feature-007-names.spec.ts.
 */
describe("Name", () => {
  const long = "Beitrag zur Gemeinschaft der Eigentümer ".repeat(5).trim();

  it("is plain text with the class of its place", () => {
    const html = renderToStaticMarkup(<Name text="Miete" className="pl-row__name" />);
    expect(html).toMatch(/^<span class="[^"]*\bpl-row__name\b[^"]*">Miete<\/span>$/);
  });

  it("contains a long name completely", () => {
    expect(renderToStaticMarkup(<Name text={long} className="cat-row__name" />)).toContain(
      `>${long}<`,
    );
  });

  it("is no button and no stop for the keyboard", () => {
    const html = renderToStaticMarkup(<Name text={long} className="cat-row__name" />);
    expect(html).toContain(long);
    expect(html).not.toMatch(/<button|role=|tabindex|aria-expanded/);
  });
});
