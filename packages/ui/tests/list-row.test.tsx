import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "../src/Card.js";
import { ListRow } from "../src/ListRow.js";

const texts = (html: string) => html.split(/<[^>]+>/).filter((text) => text !== "");

/** Feature 010, contracts/components.md; structure for phones: feature 007. */
describe("ListRow", () => {
  it("reads name, detail and amount in this order", () => {
    const html = renderToStaticMarkup(<ListRow name="Miete" detail="36 %" amount="-900,00 €" />);
    expect(texts(html)).toEqual(["Miete", "36 %", "-900,00 €"]);
  });

  it("keeps detail and amount together, apart from the name", () => {
    const html = renderToStaticMarkup(<ListRow name="Miete" detail="36 %" amount="-900,00 €" />);
    expect(html).toMatch(
      /ui-list-row__name">Miete<\/span><span class="ui-row-end"><span[^>]*>36 %<\/span><span[^>]*>-900,00 €<\/span><\/span>/,
    );
  });

  it("has no empty place for a detail that is not given", () => {
    for (const detail of [undefined, null]) {
      const html = renderToStaticMarkup(<ListRow name="Miete" detail={detail} amount="1" />);
      expect(html).not.toContain("ui-row-end__detail");
    }
  });

  it("shows what belongs to it below its line", () => {
    const html = renderToStaticMarkup(
      <ListRow name="Miete" amount="1">
        <i />
      </ListRow>,
    );
    expect(html).toMatch(/<\/div><i><\/i><\/div>$/);
  });
});

describe("Card with the end of a row", () => {
  it("shows the percentage before the total, and only with one", () => {
    expect(
      texts(
        renderToStaticMarkup(
          <Card title="Wohnen" detail="36 %" total="-900,00 €">
            Miete
          </Card>,
        ),
      ),
    ).toEqual(["Wohnen", "36 %", "-900,00 €", "Miete"]);
  });
});
