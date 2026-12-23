import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import {
  controlAnswers,
  createDistinctMonths,
  createLongMonths,
  monthAt,
  signInWith,
  TOTALS,
  type Workspace,
} from "../support/months.js";
import { openMenu } from "../support/layout.js";

/**
 * Feature 006, User Story 1 (FR-001 to FR-005, contracts/month-display.md): the
 * figures on screen belong to the month and the view that are selected, or the
 * page says why there are none. The answers are delayed, reordered or refused
 * on purpose, because on a fast connection the defect hides.
 */

interface Screen {
  readonly path: string;
  readonly hasViews: boolean;
  /** What a month without amounts shows. */
  readonly empty: string;
  readonly figures: (page: Page) => Locator;
}

const SCREENS: readonly Screen[] = [
  {
    path: "/dashboard",
    hasViews: true,
    empty: "Ausgaben0,00",
    figures: (page) => page.locator(".kpi-row"),
  },
  {
    path: "/plan",
    hasViews: true,
    empty: "Ausgaben0,00",
    figures: (page) => page.locator(".kpi-row"),
  },
  {
    path: "/transfers",
    hasViews: false,
    empty: "keine Beträge an ein Zielkonto",
    figures: (page) => page.getByTestId("transfers-list").or(page.getByTestId("transfers-empty")),
  },
];

const LOADING = "Wird geladen …";
const UNAVAILABLE = "Dieser Monat konnte nicht geladen werden.";
const OFFLINE = "Für diesen Monat liegen keine Offline-Daten vor.";

const [THIS_MONTH, NEXT_MONTH, MONTH_AFTER] = TOTALS.cash;

// Requests answered by the service worker would pass by `controlAnswers`.
test.use({ serviceWorkers: "block" });

let workspace: Workspace;
let longWorkspace: Workspace;
test.beforeAll(async ({ request }) => {
  workspace = await createDistinctMonths(request);
  longWorkspace = await createLongMonths(request);
});
test.beforeEach(async ({ page }) => {
  await signInWith(page, workspace);
});

const next = (page: Page) => page.getByRole("button", { name: "Nächster Monat" });
const previous = (page: Page) => page.getByRole("button", { name: "Vorheriger Monat" });
const notice = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });

for (const { path, hasViews, empty, figures } of SCREENS) {
  test.describe(`Feature 006: ${path} shows the selected month`, () => {
    test("no figures of another month while the selected one is loading", async ({ page }) => {
      const answers = await controlAnswers(page);
      answers.hold(monthAt(1));
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);

      await next(page).click();

      await expect(figures(page), "figures of the month before are gone").toHaveCount(0);
      await expect(notice(page, LOADING)).toBeVisible();

      await answers.release(monthAt(1));
      await expect(figures(page)).toContainText(NEXT_MONTH);
      await expect(notice(page, LOADING)).toHaveCount(0);
    });

    test("quick changes: an older selection answers last", async ({ page }) => {
      const answers = await controlAnswers(page);
      answers.hold(monthAt(1));
      answers.hold(monthAt(2));
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);

      await next(page).click();
      await next(page).click();
      await answers.release(monthAt(2));
      await expect(figures(page)).toContainText(MONTH_AFTER);
      await answers.release(monthAt(1));

      await expect(figures(page)).toContainText(MONTH_AFTER);
      await expect(figures(page)).not.toContainText(NEXT_MONTH);
    });

    test("quick changes: going on and back again", async ({ page }) => {
      const answers = await controlAnswers(page);
      answers.hold(monthAt(1));
      answers.hold(monthAt(2));
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);

      await next(page).click();
      await next(page).click();
      await previous(page).click();
      await answers.release(monthAt(1));
      await expect(figures(page)).toContainText(NEXT_MONTH);
      await answers.release(monthAt(2));

      await expect(figures(page)).toContainText(NEXT_MONTH);
      await expect(figures(page)).not.toContainText(MONTH_AFTER);
    });

    test("a month that cannot be loaded says so, and can be selected again", async ({ page }) => {
      const answers = await controlAnswers(page);
      answers.fail(monthAt(1));
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);

      await next(page).click();
      await expect(figures(page), "figures of the month before are gone").toHaveCount(0);
      await expect(notice(page, UNAVAILABLE)).toBeVisible();

      answers.recover(monthAt(1));
      await previous(page).click();
      await expect(figures(page)).toContainText(THIS_MONTH);
      await next(page).click();
      await expect(figures(page)).toContainText(NEXT_MONTH);
      await expect(notice(page, UNAVAILABLE)).toHaveCount(0);
    });

    test("a month not loaded before says so when the device is offline", async ({
      page,
      context,
    }) => {
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);
      await page.waitForLoadState("networkidle");

      await context.setOffline(true);
      await next(page).click();
      await expect(figures(page), "this month was loaded in advance").toContainText(NEXT_MONTH);
      await next(page).click();

      await expect(figures(page), "figures of the month before are gone").toHaveCount(0);
      await expect(notice(page, OFFLINE)).toBeVisible();
    });

    test("a month loaded in advance appears without the loading line", async ({ page }) => {
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);
      await page.waitForLoadState("networkidle");

      // Looks at every change of the page, so that a short flash counts too.
      await page.evaluate((text) => {
        const seen = { loading: false };
        (window as unknown as { seen: typeof seen }).seen = seen;
        new MutationObserver(() => {
          if (document.body.innerText.includes(text)) seen.loading = true;
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
      }, LOADING);
      await next(page).click();
      await expect(figures(page)).toContainText(NEXT_MONTH);

      const seen = await page.evaluate(
        () => (window as unknown as { seen: { loading: boolean } }).seen,
      );
      expect(seen.loading).toBe(false);
    });

    test("a month without amounts is not a month that cannot be loaded", async ({ page }) => {
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);

      // Everything starts this month.
      await previous(page).click();

      await expect(figures(page)).toContainText(empty);
      await expect(notice(page, UNAVAILABLE)).toHaveCount(0);
      await expect(notice(page, OFFLINE)).toHaveCount(0);
      await expect(notice(page, LOADING)).toHaveCount(0);
    });

    test("the scroll position stays the same while a month is loading", async ({ page }) => {
      await signInWith(page, longWorkspace);
      const answers = await controlAnswers(page);
      answers.hold(monthAt(1));
      await page.setViewportSize({ width: 1280, height: 500 });
      await page.goto(path);
      await expect(figures(page)).toBeVisible();

      // To the very end: any page that gets shorter moves the position.
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      const scrolledTo = () => page.evaluate(() => window.scrollY);
      const before = await scrolledTo();
      expect(before, "the page is long enough to scroll").toBeGreaterThan(100);

      // Not `.click()`: the test driver would scroll to the button first.
      await next(page).evaluate((button: HTMLButtonElement) => {
        button.click();
      });
      await expect(figures(page)).toHaveCount(0);
      await page.waitForTimeout(150);
      expect(await scrolledTo(), "while loading").toBe(before);

      await answers.release(monthAt(1));
      await expect(figures(page)).toBeVisible();
      expect(await scrolledTo(), "after loading").toBe(before);
    });

    test("leaving the page while a month is loading causes no error", async ({ page }) => {
      const answers = await controlAnswers(page);
      answers.hold(monthAt(1));
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);
      await page.waitForLoadState("load");
      await page.waitForTimeout(300);

      // From here on. Opening a page reports an error of its own in this file,
      // because the registration of the blocked service worker fails.
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });
      await next(page).click();

      // Through the navigation, so that the page stays open in the background.
      await openMenu(page);
      await page
        .getByRole("link", { name: "Verpflichtungen" })
        .first()
        .evaluate((link: HTMLAnchorElement) => {
          link.click();
        });
      await page.waitForURL("**/commitments");
      await answers.release(monthAt(1));

      await expect(page.getByRole("heading", { name: "Verpflichtungen" })).toBeVisible();
      expect(problems).toEqual([]);
    });

    test("the status line is accessible", async ({ page }) => {
      const answers = await controlAnswers(page);
      answers.hold(monthAt(1));
      answers.fail(monthAt(2));
      await page.goto(path);
      await expect(figures(page)).toContainText(THIS_MONTH);
      const region = page.getByRole("status").filter({ has: page.locator(".status-banner") });

      await next(page).click();
      await expect(region).toHaveText(LOADING);
      await expectNoSeriousA11yViolations(page, `${path} while loading`, ".status-banner");

      await next(page).click();
      await expect(region).toHaveText(UNAVAILABLE);
      await expectNoSeriousA11yViolations(page, `${path} not loaded`, ".status-banner");
    });

    if (hasViews) {
      test("a quick change of the view never shows the other view", async ({ page }) => {
        const answers = await controlAnswers(page);
        answers.hold(monthAt(0), "smoothed");
        await page.goto(path);
        await expect(figures(page)).toContainText(THIS_MONTH);

        await page.getByRole("button", { name: "Geglättet" }).click();
        await page.getByRole("button", { name: "Kassenwirksam" }).click();
        await answers.release(monthAt(0), "smoothed");

        await expect(figures(page)).toContainText(THIS_MONTH);
        await expect(figures(page)).not.toContainText(TOTALS.smoothed[0]);
      });
    } else {
      test("a month loaded in advance answers last", async ({ page }) => {
        const answers = await controlAnswers(page);
        answers.hold(monthAt(1));
        await page.goto(path);
        await expect(figures(page)).toContainText(THIS_MONTH);

        await answers.release(monthAt(1));

        await expect(figures(page)).toContainText(THIS_MONTH);
        await expect(figures(page)).not.toContainText(NEXT_MONTH);
      });
    }
  });
}
