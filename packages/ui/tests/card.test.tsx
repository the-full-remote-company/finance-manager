import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "../src/Card.js";

/** Feature 010, contracts/components.md: title, optional total, content. */
describe("Card", () => {
  it("has a heading of the level it is given, and level 2 without one", () => {
    expect(renderToStaticMarkup(<Card title="Rücklagen">x</Card>)).toMatch(
      /<h2[^>]*>Rücklagen<\/h2>/,
    );
    expect(
      renderToStaticMarkup(
        <Card title="Rücklagen" headingLevel={3}>
          x
        </Card>,
      ),
    ).toMatch(/<h3[^>]*>Rücklagen<\/h3>/);
  });

  it("shows title, total and content in this order", () => {
    const html = renderToStaticMarkup(
      <Card title="Wohnen" total="-900,00 €">
        Miete
      </Card>,
    );
    expect(html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|")).toBe("|Wohnen|-900,00 €|Miete|");
  });

  it("says beside the title what the content shows", () => {
    const html = renderToStaticMarkup(
      <Card title="Wohnen" note="in Euro">
        Miete
      </Card>,
    );
    expect(html).toMatch(/<h2[^>]*>Wohnen<\/h2><span class="ui-card__note">in Euro<\/span>/);
  });

  it("has no empty place for a total or a title that is not given", () => {
    expect(renderToStaticMarkup(<Card title="Wohnen">x</Card>)).not.toMatch(
      /ui-card__(total|note)/,
    );
    const html = renderToStaticMarkup(<Card>x</Card>);
    expect(html).not.toMatch(/<h\d|ui-card__header/);
    expect(html).toContain("x");
  });

  it("lets rows reach its edges if asked to", () => {
    expect(renderToStaticMarkup(<Card>x</Card>)).toContain('class="ui-card__body"');
    expect(renderToStaticMarkup(<Card flush>x</Card>)).not.toContain('class="ui-card__body"');
  });
});
