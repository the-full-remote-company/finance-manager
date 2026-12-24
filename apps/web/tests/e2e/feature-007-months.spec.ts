import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import {
  createLayoutWorkspace,
  createLongMonths,
  signInWith,
  type LayoutWorkspace,
  type Workspace,
} from "../support/months.js";

/**
 * Feature 007, User Story 1: the month can be read on a phone. What is left
 * comes first, every name stands with its amount, and the month they belong to
 * stays in view (FR-004, FR-005, FR-012, FR-018, SC-004, SC-006).
 */

// Also when the project is a computer: the size is set here.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.describe.configure({ mode: "parallel" });

/** Long names, amounts of seven digits, a shortfall. */
let household: LayoutWorkspace;
/** The same twelve expenses in every month: long pages of the same height. */
let long: Workspace;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  household = await createLayoutWorkspace(request);
  await request.dispose();
  const other = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  long = await createLongMonths(other);
  await other.dispose();
});

interface Screen {
  path: string;
  /** Is there as soon as the month is. */
  figures: (page: Page) => Locator;
}

const PLAN: Screen = { path: "/plan", figures: (page) => page.getByTestId("retrieved-at") };
const WITH_VIEWS: Screen[] = [
  { path: "/dashboard", figures: (page) => page.getByTestId("retrieved-at") },
  PLAN,
];
const WITH_MONTH: Screen[] = [
  ...WITH_VIEWS,
  { path: "/transfers", figures: (page) => page.getByTestId("transfers-list") },
];

const month = (page: Page) => page.getByRole("navigation", { name: /^Monatsnavigation/ });
const topBar = (page: Page) => page.locator(".app-topbar");

async function open(page: Page, workspace: Workspace, { path, figures }: Screen): Promise<void> {
  await signInWith(page, workspace);
  await page.goto(path);
  await expect(figures(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function scrollToEnd(page: Page): Promise<number> {
  const position = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    return window.scrollY;
  });
  expect(position, "the page is long enough to scroll").toBeGreaterThan(150);
  return position;
}

async function boxOf(element: Locator) {
  const box = await element.boundingBox();
  if (box === null) throw new Error("the element is not drawn");
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
}

for (const screen of WITH_VIEWS) {
  test(`Feature 007: ${screen.path} shows what is left first, and all figures at once`, async ({
    page,
  }) => {
    await open(page, household, screen);
    const amounts = page.locator(".ui-summary__amount");
    const [income, expenses, reserves] = [amounts.nth(0), amounts.nth(1), amounts.nth(2)];
    const remaining = page.locator(".ui-summary__figure");
    await expect(page.locator(".ui-summary__label")).toHaveText("Fehlbetrag");
    await expect(income).toContainText("Einnahmen");
    await expect(expenses).toContainText("Ausgaben");
    await expect(reserves).toContainText("Rücklagen");
    await expect(amounts.nth(3)).toContainText("Fehlbetrag");

    for (const part of [remaining, income, expenses, reserves, amounts.nth(3)]) {
      await expect(part, "visible without scrolling").toBeInViewport({ ratio: 1 });
    }
    const first = await boxOf(remaining);
    expect(first.bottom, "above the income").toBeLessThanOrEqual((await boxOf(income)).y);
    expect(first.bottom, "above the expenses").toBeLessThanOrEqual((await boxOf(expenses)).y);
    const card = await boxOf(page.locator(".ui-card").filter({ has: remaining }));
    expect([card.x, card.width], "the full width").toEqual([16, 390 - 32]);
  });

  test(`Feature 007: ${screen.path} shows income and expenses side by side if both fit`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 844 });
    await open(page, long, screen);
    const income = await boxOf(page.locator(".ui-summary__amount").nth(0));
    const expenses = await boxOf(page.locator(".ui-summary__amount").nth(1));
    expect(expenses.y).toBe(income.y);
    expect(expenses.x).toBeGreaterThan(income.right);

    // On the narrowest phone, amounts of seven digits do not fit beside each other.
    await page.setViewportSize({ width: 320, height: 844 });
    await signInWith(page, household);
    await page.reload();
    await expect(page.locator(".ui-summary__label")).toHaveText("Fehlbetrag");
    const above = await boxOf(page.locator(".ui-summary__amount").nth(0));
    const below = await boxOf(page.locator(".ui-summary__amount").nth(1));
    expect(below.y).toBeGreaterThanOrEqual(above.bottom);
  });

  test(`Feature 007: ${screen.path} has month and view across the full width`, async ({ page }) => {
    await open(page, household, screen);
    const previous = await boxOf(month(page).getByRole("button", { name: "Vorheriger Monat" }));
    const next = await boxOf(month(page).getByRole("button", { name: "Nächster Monat" }));
    expect(previous.x, "one arrow at the left edge").toBe(16);
    expect(next.right, "the other one at the right edge").toBe(390 - 16);
    const views = await boxOf(page.getByRole("group", { name: "Ansicht" }));
    expect([views.x, views.width]).toEqual([16, 390 - 32]);
    expect(views.y, "below the month").toBeGreaterThanOrEqual(next.bottom);
  });
}

/** Where name, amount and what stands between them are drawn, in every row. */
async function rowsOf(page: Page, row: string, name: string, amount: string, between: string) {
  return page.locator(row).evaluateAll(
    (rows, selectors) =>
      rows.map((element) => {
        const textBox = (part: Element) => {
          const range = document.createRange();
          range.selectNodeContents(part);
          const { left, right, top, bottom } = range.getBoundingClientRect();
          return { left, right, top, bottom };
        };
        const nameBox = element.querySelector(selectors.name);
        const amountBox = element.querySelector(selectors.amount);
        const extra = element.querySelector(selectors.between);
        if (!nameBox || !amountBox) throw new Error("a row without name or amount");
        return {
          text: nameBox.textContent.slice(0, 40),
          name: textBox(nameBox),
          amount: textBox(amountBox),
          extra: extra ? textBox(extra) : null,
        };
      }),
    { name, amount, between },
  );
}

for (const { path, view, row, name, amount, between } of [
  {
    path: "/dashboard",
    view: "cash",
    row: ".ui-list-row",
    name: ".ui-list-row__name",
    amount: ".amt",
    between: ".ui-row-end__detail",
  },
  {
    path: "/plan",
    view: "smoothed",
    row: ".ui-list-row",
    name: ".ui-list-row__name",
    amount: ".amt",
    between: ".ui-row-end__detail",
  },
  {
    path: "/plan",
    view: "cash",
    row: ".ui-card__header",
    name: ".name",
    amount: ".amt",
    between: ".ui-row-end__detail",
  },
]) {
  test(`Feature 007: ${path}, ${row}: an amount that does not fit stands below its name`, async ({
    page,
  }) => {
    await page.addInitScript((chosen) => {
      window.localStorage.setItem("finance.dashboard.presentation", chosen);
    }, view);
    await page.setViewportSize({ width: 360, height: 800 });
    await signInWith(page, household);
    await page.goto(path);
    await expect(page.getByTestId("retrieved-at")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const rows = await rowsOf(page, row, name, amount, between);
    const isBelow = (entry: (typeof rows)[number]) => entry.amount.top >= entry.name.bottom - 2;
    expect(rows.filter(isBelow).length, "some amounts are below").toBeGreaterThan(0);
    expect(rows.filter((entry) => !isBelow(entry)).length, "some are beside").toBeGreaterThan(0);

    const edge = Math.max(...rows.map((entry) => entry.amount.right));
    for (const entry of rows) {
      expect(entry.amount.right, `${entry.text}: on the right`).toBeCloseTo(edge, 0);
      if (!isBelow(entry)) {
        expect(entry.amount.left, `${entry.text}: beside the name`).toBeGreaterThan(
          entry.name.right,
        );
      }
      // A percentage or a mark stays with the amount, and never takes room from the name.
      if (entry.extra) {
        expect(entry.extra.right, `${entry.text}: before the amount`).toBeLessThan(
          entry.amount.left,
        );
        expect(entry.extra.bottom, `${entry.text}: on the line of the amount`).toBeGreaterThan(
          entry.amount.top,
        );
        expect(entry.extra.top, `${entry.text}: on the line of the amount`).toBeLessThan(
          entry.amount.bottom,
        );
      }
    }
    expect(
      rows.some((entry) => entry.extra !== null),
      "a percentage or a mark is there",
    ).toBe(true);
  });
}

for (const screen of WITH_MONTH) {
  test.describe(`Feature 007: the month on ${screen.path}`, () => {
    test("stays below the top bar while scrolling", async ({ page }) => {
      await open(page, long, screen);
      for (const size of [
        { width: 390, height: 600 },
        { width: 320, height: 480 },
      ]) {
        await page.setViewportSize(size);
        await scrollToEnd(page);
        const where = `${String(size.width)} x ${String(size.height)}`;
        await expect(month(page), where).toBeInViewport({ ratio: 1 });
        const bar = await boxOf(topBar(page));
        const row = await boxOf(month(page));
        expect(row.y, `${where}: directly below the bar`).toBe(bar.bottom);
        expect(row.bottom, `${where}: bar and month take at most 108 pixels`).toBeLessThanOrEqual(
          108,
        );
        expect([row.x, row.width], `${where}: nothing shows beside it`).toEqual([0, size.width]);
        // Nothing of the page shows through or lies above it.
        const covered = await month(page).evaluate((node) => {
          const box = node.getBoundingClientRect();
          const points = [0.02, 0.25, 0.5, 0.75, 0.98].map((part) => box.left + box.width * part);
          return points.some((x) => {
            const top = document.elementFromPoint(x, box.top + box.height / 2);
            return top === null || !node.contains(top);
          });
        });
        expect(covered, `${where}: covered`).toBe(false);
        const background = (element: Locator) =>
          element.evaluate((node) => getComputedStyle(node).backgroundColor);
        expect(await background(month(page)), `${where}: the page does not shine through`).toBe(
          await background(page.locator(".app-content")),
        );
      }
    });

    test("scrolls away on a screen 400 pixels high", async ({ page }) => {
      await open(page, long, screen);
      await page.setViewportSize({ width: 390, height: 400 });
      await scrollToEnd(page);
      await expect(month(page)).not.toBeInViewport();
      await expect(topBar(page)).toBeInViewport({ ratio: 1 });
    });

    test("changes with a tap, and the page stays where it is", async ({ page }) => {
      await open(page, long, screen);
      await page.setViewportSize({ width: 390, height: 600 });
      const before = await month(page).innerText();
      const position = await scrollToEnd(page);
      // A real tap: `click` and `Locator.tap` scroll the page by themselves.
      const arrow = await boxOf(month(page).getByRole("button", { name: "Nächster Monat" }));
      expect(arrow.y, "the arrow is on the screen").toBeGreaterThanOrEqual(0);
      await page.touchscreen.tap(arrow.x + arrow.width / 2, arrow.y + arrow.height / 2);

      await expect(month(page)).not.toHaveText(before);
      expect(await month(page).innerText()).not.toBe(before);
      await expect(screen.figures(page)).toBeAttached();
      expect(await page.evaluate(() => window.scrollY)).toBe(position);
    });

    test("lies under the open menu", async ({ page }) => {
      await open(page, long, screen);
      const row = await boxOf(month(page));
      await page.getByRole("button", { name: "Menü", exact: true }).tap();
      const navigation = page.getByRole("navigation", { name: "Hauptnavigation" });
      await expect(navigation).toBeVisible();
      // Compared as drawn: a covered page is `inert`, so the browser cannot be
      // asked what lies on top.
      const clip = { x: 0, y: row.y, width: row.width, height: row.height };
      const withMonth = await page.screenshot({ clip });
      await page.locator(".ui-month-nav, .transfers-month").evaluate((node: HTMLElement) => {
        node.style.visibility = "hidden";
      });
      const without = await page.screenshot({ clip });
      expect(withMonth.equals(without), "the month shows through the menu").toBe(true);
    });
  });
}

test("Feature 007: the month does not cover what has the focus", async ({ page }) => {
  await open(page, household, PLAN);
  await page.setViewportSize({ width: 320, height: 480 });
  await scrollToEnd(page);
  const shortened = page.locator(".app-content button[aria-expanded]");
  await expect(shortened.last()).toBeVisible();
  await shortened.last().focus();
  // Backwards: the page scrolls up, and each name comes in from the top.
  const steps = (await shortened.count()) - 1;
  expect(steps).toBeGreaterThan(0);
  for (let step = 0; step < steps; step += 1) {
    await page.keyboard.press("Shift+Tab");
    const { top, name } = await page.evaluate(() => ({
      top: document.activeElement?.getBoundingClientRect().top ?? 0,
      name: document.activeElement?.textContent.slice(0, 30) ?? "",
    }));
    expect(top, `${name} is covered`).toBeGreaterThanOrEqual((await boxOf(month(page))).bottom);
  }
});

test("Feature 007: dashboard, plan and transfers pass the scan while scrolled", async ({
  page,
}) => {
  for (const screen of WITH_MONTH) {
    await open(page, long, screen);
    await page.setViewportSize({ width: 390, height: 600 });
    await scrollToEnd(page);
    await expectNoSeriousA11yViolations(page, `${screen.path}, scrolled down`);
  }
});
