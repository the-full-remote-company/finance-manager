import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageHeader } from "../src/PageHeader.js";

/** Feature 010, contracts/components.md: `<h1>` and actions. */
describe("PageHeader", () => {
  it("has the one title of the page", () => {
    const html = renderToStaticMarkup(<PageHeader title="Monatsplan" />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Monatsplan<\/h1>/);
  });

  it("puts the actions after the title", () => {
    const html = renderToStaticMarkup(
      <PageHeader title="Verpflichtungen" actions={<a href="/new">Neu</a>} />,
    );
    expect(html.indexOf("<h1")).toBeLessThan(html.indexOf("<a"));
    expect(html).toContain('<a href="/new">Neu</a>');
  });

  it("has no empty place for actions that are not given", () => {
    expect(renderToStaticMarkup(<PageHeader title="Konten" />)).not.toContain("__actions");
  });
});
