import { expect, test, type Page } from "@playwright/test";
import { firstOfMonth } from "../support/amount-entry.js";
import { createWorkspace, signInWith, type Workspace } from "../support/months.js";

/**
 * Feature 004, User Story 3: the design system's typefaces come from the app
 * itself (FR-016, SC-005), and a label meant for screen readers only is hidden
 * on screen (FR-019).
 *
 * This file must not spell out the class name of that label: Tailwind scans
 * the tests too, and the name alone would generate the class and let the test
 * pass without the fix (research R11).
 */

/** The weights the design system names (contracts/styles.md, "Typefaces"). */
const TYPEFACES = [
  "800 1em 'Bricolage Grotesque'",
  "400 1em 'IBM Plex Sans'",
  "600 1em 'IBM Plex Sans'",
  "400 1em 'JetBrains Mono'",
] as const;

const PAGES = [
  "/dashboard",
  "/plan",
  "/commitments",
  "/transfers",
  "/settings/accounts",
  "/settings/categories",
  "/settings/data",
] as const;

async function createExpense(workspace: Workspace): Promise<void> {
  await workspace.create("commitments.create", {
    name: "Miete",
    direction: "expense",
    kind: "expense",
    categoryId: await workspace.create("categories.create", {
      name: "Wohnen",
      direction: "expense",
    }),
    sourceAccountId: await workspace.create("accounts.create", { name: "Girokonto" }),
    rhythm: "monthly",
    startDate: firstOfMonth(0),
    initialAmount: { minor: "90000", currency: "EUR" },
  });
}

/**
 * For each typeface: whether the page declares a face for it that loads, and
 * whether `document.fonts.check` is then true. `check` alone is also true when
 * no face is declared at all, so the faces are counted first.
 */
async function typefaces(page: Page): Promise<Record<string, boolean>> {
  return page.evaluate(
    async (specs) => {
      await document.fonts.ready;
      const result: Record<string, boolean> = {};
      for (const spec of specs) {
        const faces = await document.fonts.load(spec);
        result[spec] = faces.length > 0 && document.fonts.check(spec);
      }
      return result;
    },
    TYPEFACES as unknown as string[],
  );
}

test.describe("Feature 004: typefaces and hidden labels", () => {
  test("the label before an amount is hidden and still announced", async ({ page, request }) => {
    const workspace = await createWorkspace(request, "hidden-label");
    await createExpense(workspace);
    await signInWith(page, workspace);
    await page.goto("/dashboard");

    const total = page.locator(".cat-row--total .cat-row__amount");
    const label = total.locator(".amt > span", { hasText: "Ausgabe" });
    await expect(label).toHaveText("Ausgabe");

    // No visible size: at most the 1 × 1 px box of the hidden-label utility.
    const box = await label.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(1);
    expect(box!.height).toBeLessThanOrEqual(1);

    // Still in the accessibility tree, before the amount.
    expect(await total.ariaSnapshot()).toMatch(/Ausgabe\s+-900,00\s€/);
  });

  test("every page shows the three typefaces, from the app only", async ({ page, request }) => {
    const workspace = await createWorkspace(request, "typefaces");
    await createExpense(workspace);
    await signInWith(page, workspace);

    const appHost = new URL(test.info().project.use.baseURL ?? "http://localhost:3000").host;
    const elsewhere: string[] = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && url.host !== appHost) elsewhere.push(req.url());
    });

    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const loaded = await typefaces(page);
      expect(loaded, path).toEqual(Object.fromEntries(TYPEFACES.map((spec) => [spec, true])));
    }

    expect(elsewhere).toEqual([]);
  });
});
