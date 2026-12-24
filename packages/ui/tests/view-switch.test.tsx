import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ViewSwitch } from "../src/ViewSwitch.js";

/** Feature 010, contracts/components.md. */
describe("ViewSwitch", () => {
  const html = renderToStaticMarkup(
    <ViewSwitch
      label="Ansicht"
      views={[
        { value: "cash", label: "Kassenwirksam" },
        { value: "smoothed", label: "Geglättet" },
      ]}
      chosen="smoothed"
      onChoose={() => undefined}
    />,
  );

  it("is a named group in the look of the design system", () => {
    expect(html).toMatch(/^<div class="seg [^"]*" role="group" aria-label="Ansicht">/);
  });

  it("says which view is chosen, not only by colour", () => {
    expect(
      [...html.matchAll(/aria-pressed="(\w+)"[^>]*>([^<]+)</g)].map(([, on, name]) => [name, on]),
    ).toEqual([
      ["Kassenwirksam", "false"],
      ["Geglättet", "true"],
    ]);
  });
});
