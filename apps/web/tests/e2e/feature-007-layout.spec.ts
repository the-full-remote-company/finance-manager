import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { expectLayoutAtEveryWidth, missingOnPhone, setWidth } from "../support/layout.js";
import { createLayoutWorkspace, signInWith, type LayoutWorkspace } from "../support/months.js";

/**
 * Feature 007, FR-001 to FR-008: names of 30 and of 200 letters and large
 * amounts fit on all 12 pages, at 320, 360, 390 and 768 pixels.
 */

interface LayoutPage {
  name: string;
  path: string | ((workspace: LayoutWorkspace) => string);
  /** Is on the page as soon as its data is. */
  ready: string;
  /** Dashboard and plan: the view that is chosen. */
  view?: "smoothed";
}

const PUBLIC_PAGES: LayoutPage[] = [
  { name: "sign-in", path: "/sign-in", ready: "h1" },
  { name: "registration", path: "/register", ready: "h1" },
  { name: "confirmation", path: "/confirm", ready: "h1" },
];

const PAGES: LayoutPage[] = [
  { name: "dashboard", path: "/dashboard", ready: "[data-testid='retrieved-at']" },
  { name: "monthly plan", path: "/plan", ready: "[data-testid='retrieved-at']" },
  // Only here, a mark stands between name and amount.
  {
    name: "monthly plan, smoothed",
    path: "/plan",
    ready: ".ui-list-row .ui-row-end__detail",
    view: "smoothed",
  },
  { name: "commitments", path: "/commitments", ready: ".ui-list-row" },
  { name: "new commitment", path: "/commitments/new", ready: "#commitment-category option" },
  {
    name: "opened commitment",
    path: ({ commitmentId }) => `/commitments/${commitmentId}`,
    ready: ".ui-list-row",
  },
  { name: "transfers", path: "/transfers", ready: "[data-testid='transfers-list']" },
  { name: "accounts", path: "/settings/accounts", ready: "table" },
  { name: "categories", path: "/settings/categories", ready: "table" },
  { name: "data management", path: "/settings/data", ready: "h1" },
];

test.describe("Feature 007: everything fits on a phone and a tablet", () => {
  let workspace: LayoutWorkspace;

  test.beforeAll(async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL: baseURL ?? "" });
    workspace = await createLayoutWorkspace(request);
    await request.dispose();
  });

  for (const { name, path, ready, view } of [...PUBLIC_PAGES, ...PAGES]) {
    test(name, async ({ page }) => {
      if (!PUBLIC_PAGES.some((entry) => entry.name === name)) await signInWith(page, workspace);
      if (view !== undefined) {
        await page.addInitScript((chosen) => {
          window.localStorage.setItem("finance.dashboard.presentation", chosen);
        }, view);
      }
      await page.goto(typeof path === "string" ? path : path(workspace));
      await page.locator(ready).first().waitFor({ state: "attached" });
      await page.evaluate(() => document.fonts.ready);

      await expectLayoutAtEveryWidth(page, name);
      const missing = await missingOnPhone(page);
      expect.soft(missing, `${name}: shown on a computer, missing on a phone`).toEqual([]);

      await setWidth(page, 390);
      await expectNoSeriousA11yViolations(page, `${name} at 390 pixels`);
    });
  }
});
