import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { layoutProblems, setWidth } from "../support/layout.js";
import { LOOK_WIDTHS, tooSmall, weakBorders, withoutComputerExceptions } from "../support/look.js";
import { createLayoutWorkspace, signInWith, type LayoutWorkspace } from "../support/months.js";

/**
 * Feature 010, SC-002, SC-003 and SC-006: the floor of every page, with names of
 * 200 letters and amounts of seven digits. `layoutProblems` looks at sideways
 * scrolling, cut off parts and targets of 44 pixels.
 */

// Also when the project is a phone: the size is set here.
test.use({ viewport: { width: 1280, height: 800 } });
test.describe.configure({ mode: "parallel" });

let household: LayoutWorkspace;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  household = await createLayoutWorkspace(request);
  await request.dispose();
});

/** Each page with something that is there once its data is. */
const PAGES = [
  ["/sign-in", "form"],
  ["/register", "form"],
  ["/confirm", "h1"],
  ["/dashboard", "[data-testid='retrieved-at']"],
  ["/plan", "[data-testid='retrieved-at']"],
  ["/commitments", ".ui-list-row"],
  ["/commitments/new", "#commitment-category option"],
  ["/commitments/[id]", ".ui-list-row"],
  ["/transfers", "[data-testid='transfers-list']"],
  ["/settings/accounts", "table"],
  ["/settings/categories", "table"],
  ["/settings/data", "form"],
] as const;

for (const [path, ready] of PAGES) {
  test(`Feature 010: the floor of every page, ${path}`, async ({ page }) => {
    await signInWith(page, household);
    await page.goto(path.replace("[id]", household.commitmentId));
    await page.locator(ready).first().waitFor({ state: "attached" });
    await page.evaluate(() => document.fonts.ready);

    // Every page stands on cards (FR-001), and every field in one.
    await expect(page.locator(".ui-card").first()).toBeVisible();
    await expect(page.locator(".field")).toHaveCount(
      await page.locator(":is(.ui-card, dialog) .field").count(),
    );
    await expect(page.locator("h1")).toHaveCount(1);

    for (const width of LOOK_WIDTHS) {
      await setWidth(page, width);
      const where = `${path} at ${String(width)} pixels`;
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${where}: no sideways scrolling`,
      ).toBeLessThanOrEqual(width);
      expect(withoutComputerExceptions(await layoutProblems(page), width), where).toEqual([]);
      expect(await tooSmall(page, "body"), where).toEqual([]);
      expect(await weakBorders(page, "body"), where).toEqual([]);
      await expectNoSeriousA11yViolations(page, where);
    }
  });
}
