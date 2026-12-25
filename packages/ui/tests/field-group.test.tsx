import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FieldGroup } from "../src/FieldGroup.js";
import { Select } from "../src/Select.js";

const select = (id: string, label: string) => (
  <Select id={id} label={label} value="" onChange={() => undefined} options={[]} />
);

/** Feature 010, contracts/components.md and research R11. */
describe("FieldGroup", () => {
  it("is a group named by its heading", () => {
    const html = renderToStaticMarkup(<FieldGroup title="Zahlung">x</FieldGroup>);
    const heading = /<h2[^>]*><span id="([^"]+)">Zahlung<\/span><\/h2>/.exec(html);
    expect(heading).not.toBeNull();
    expect(html).toContain(`role="group" aria-labelledby="${heading?.[1] ?? ""}"`);
  });

  it("gives each group a name of its own", () => {
    const html = renderToStaticMarkup(
      <>
        <FieldGroup title="Zahlung">x</FieldGroup>
        <FieldGroup title="Vertrag">y</FieldGroup>
      </>,
    );
    const names = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map(([, id]) => id);
    expect(new Set(names).size).toBe(2);
  });

  it("has a heading of the level it is given", () => {
    const html = renderToStaticMarkup(
      <FieldGroup title="Zahlung" headingLevel={3}>
        x
      </FieldGroup>,
    );
    expect(html).toMatch(/<h3[^>]*>.*Zahlung.*<\/h3>/);
    expect(html).not.toContain("<h2");
  });

  it("keeps the fields in the order given, below the heading", () => {
    const html = renderToStaticMarkup(
      <FieldGroup title="Zahlung">
        {select("source", "Konto")}
        {false}
        {select("rhythm", "Rhythmus")}
      </FieldGroup>,
    );
    const texts = html.split(/<[^>]+>/).filter((text) => text !== "");
    expect(texts).toEqual(["Zahlung", "Konto", "Rhythmus"]);
  });
});
