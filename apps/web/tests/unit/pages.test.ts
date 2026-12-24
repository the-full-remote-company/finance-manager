import { describe, expect, it } from "vitest";
import { NAV_PAGES, pageAt } from "../../lib/pages.js";
import messages from "../../messages/de.json" with { type: "json" };

/**
 * Feature 007, the table "Pages" in specs/007-phone-layout/data-model.md: what
 * the top bar calls an address, and which entry the navigation marks for it.
 */

/** The German text behind a key such as "nav.plan". */
function textOf(key: string | undefined): unknown {
  return key
    ?.split(".")
    .reduce<unknown>((part, name) => (part as Record<string, unknown>)[name], messages);
}

describe("the list of pages", () => {
  it("has the seven pages of the navigation, in order and in two groups", () => {
    const entries = NAV_PAGES.map(({ href, titleKey, group }) => [href, textOf(titleKey), group]);
    expect(entries).toEqual([
      ["/dashboard", "Übersicht", "main"],
      ["/plan", "Monatsplan", "main"],
      ["/commitments", "Verpflichtungen", "main"],
      ["/transfers", "Überweisungen", "main"],
      ["/settings/accounts", "Konten", "settings"],
      ["/settings/categories", "Kategorien", "settings"],
      ["/settings/data", "Datenverwaltung", "settings"],
    ]);
  });

  it("has an icon of its own for each of them (feature 010, FR-005)", () => {
    expect(NAV_PAGES.map(({ href, icon }) => [href, icon])).toEqual([
      ["/dashboard", "home"],
      ["/plan", "plan"],
      ["/commitments", "list"],
      ["/transfers", "transfer"],
      ["/settings/accounts", "account"],
      ["/settings/categories", "category"],
      ["/settings/data", "data"],
    ]);
  });

  it.each([
    ["/dashboard", "Übersicht", "/dashboard"],
    ["/plan", "Monatsplan", "/plan"],
    ["/commitments", "Verpflichtungen", "/commitments"],
    ["/transfers", "Überweisungen", "/transfers"],
    ["/settings/accounts", "Konten", "/settings/accounts"],
    ["/settings/categories", "Kategorien", "/settings/categories"],
    ["/settings/data", "Datenverwaltung", "/settings/data"],
    ["/commitments/new", "Neue Verpflichtung", "/commitments"],
    [
      "/commitments/0b5f2a52-3c1e-4c0e-9f0a-6f1f3a1c2d4e",
      "Verpflichtung bearbeiten",
      "/commitments",
    ],
  ])("%s is called %s and marks %s", (address, name, marked) => {
    const page = pageAt(address);
    expect(textOf(page?.titleKey)).toBe(name);
    expect(page?.navHref).toBe(marked);
  });

  it("knows nothing about other addresses", () => {
    expect(pageAt("/sign-in")).toBeNull();
    expect(pageAt("/")).toBeNull();
    expect(pageAt("/planning")).toBeNull();
  });
});
