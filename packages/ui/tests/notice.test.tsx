import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Notice } from "../src/Notice.js";

/** Feature 010, contracts/components.md: empty, loading, offline, error. */
describe("Notice", () => {
  it("has its status region before there is a text", () => {
    expect(renderToStaticMarkup(<Notice text={null} />)).toBe('<div role="status"></div>');
  });

  it("puts the text into the same region", () => {
    const html = renderToStaticMarkup(<Notice text="Wird geladen …" />);
    expect(html).toMatch(/^<div role="status"><p[^>]*>Wird geladen …<\/p><\/div>$/);
  });
});
