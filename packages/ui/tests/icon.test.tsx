import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Icon, ICON_NAMES } from "../src/Icon.js";

/** Feature 010, research R7: 13 line drawings that accompany a word. */
describe("Icon", () => {
  it("has the 13 drawings, each different from the others", () => {
    expect(ICON_NAMES).toHaveLength(13);
    const drawings = ICON_NAMES.map((name) => renderToStaticMarkup(<Icon name={name} />));
    expect(new Set(drawings).size).toBe(13);
  });

  it.each(ICON_NAMES)("%s is a line drawing in the colour of the text", (name) => {
    const html = renderToStaticMarkup(<Icon name={name} />);
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('stroke-width="2"');
    expect(html).toContain('fill="none"');
    expect(html).toMatch(/<path d="M[^"]+"/);
  });

  it.each(ICON_NAMES)("%s says nothing to screen readers", (name) => {
    const html = renderToStaticMarkup(<Icon name={name} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/<title|aria-label|role=|tabindex/);
  });
});
