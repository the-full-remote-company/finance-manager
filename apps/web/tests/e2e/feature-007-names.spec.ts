import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { firstOfMonth } from "../support/amount-entry.js";
import { setWidth } from "../support/layout.js";
import { createWorkspace, signInWith, WORD_200, type Workspace } from "../support/months.js";

/**
 * Feature 007, FR-003: a name that ends with "…" can be read completely with
 * one tap or key press (specs/007-phone-layout/contracts/layout.md, `Name`).
 */

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.describe.configure({ mode: "parallel" });

const SHORT = "Miete";
/** Too long for a phone, but not for a tablet. */
const MEDIUM = "Beitrag zur Gemeinschaft der Eigentümer Nordwest";
const CATEGORY = "Wohnen, Nebenkosten und Instandhaltung im Mehrfamilienhaus";

let workspace: Workspace;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  workspace = await createWorkspace(request, "names");
  const sourceAccountId = await workspace.create("accounts.create", { name: "Girokonto" });
  const categoryId = await workspace.create("categories.create", {
    name: CATEGORY,
    direction: "expense",
  });
  for (const name of [SHORT, MEDIUM, WORD_200]) {
    await workspace.create("commitments.create", {
      name,
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId,
      rhythm: "monthly",
      startDate: firstOfMonth(0),
      initialAmount: { minor: "8000", currency: "EUR" },
    });
  }
  await request.dispose();
});

test.beforeEach(async ({ page }) => {
  await signInWith(page, workspace);
});

async function openPlan(page: Page): Promise<void> {
  await page.goto("/plan");
  await expect(page.getByTestId("retrieved-at")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const inPlan = (page: Page, name: string) =>
  page.locator(".ui-list-row__name").filter({ hasText: name });
const buttonFor = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** All of the text can be seen: nothing cuts it off, on whichever line. */
async function isComplete(page: Page, name: string): Promise<boolean> {
  return inPlan(page, name).evaluate((element) => {
    const place = element.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(element);
    return [...range.getClientRects()].every(
      (rect) => rect.right <= place.right + 1 && rect.bottom <= place.bottom + 1,
    );
  });
}

test("Feature 007: a name that fits is plain text and no stop for the keyboard", async ({
  page,
}) => {
  await openPlan(page);
  // The button for the long name proves that the names have been measured.
  await expect(buttonFor(page, WORD_200)).toBeVisible();
  await expect(inPlan(page, SHORT)).toHaveText(SHORT);
  await expect(buttonFor(page, SHORT)).toHaveCount(0);
  await expect(inPlan(page, SHORT).locator("button, [tabindex]")).toHaveCount(0);
});

for (const name of [MEDIUM, WORD_200]) {
  const label = `${String(name.length)} letters`;

  test(`Feature 007: a name of ${label} opens and closes with a tap`, async ({ page }) => {
    await openPlan(page);
    const button = buttonFor(page, name);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(inPlan(page, name)).toHaveCSS("text-overflow", "ellipsis");
    expect(await isComplete(page, name)).toBe(false);
    const closed = await button.boundingBox();
    expect(closed?.height, "a target for a thumb").toBeGreaterThanOrEqual(44);

    await button.tap();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    expect(await isComplete(page, name)).toBe(true);
    // Shown completely, it still makes nothing wider.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expectNoSeriousA11yViolations(page, "a name shown completely");

    await button.tap();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    expect(await isComplete(page, name)).toBe(false);
    expect(await button.boundingBox()).toEqual(closed);
  });
}

test("Feature 007: a shortened name opens and closes with the keyboard", async ({ page }) => {
  await openPlan(page);
  const button = buttonFor(page, MEDIUM);
  await expect(button).toBeVisible();
  await page.getByRole("group", { name: "Ansicht" }).getByRole("button").last().focus();
  // First the section title above the names, then the name.
  await page.keyboard.press("Tab");
  await expect(buttonFor(page, CATEGORY)).toBeFocused();
  for (let step = 0; step < 2; step += 1) {
    await page.keyboard.press("Tab");
    if (await button.evaluate((node) => node === document.activeElement)) break;
  }
  await expect(button).toBeFocused();

  for (const key of ["Enter", "Space"]) {
    await page.keyboard.press(key);
    await expect(button).toHaveAttribute("aria-expanded", "true");
    expect(await isComplete(page, MEDIUM)).toBe(true);
    await expect(button, "keeps the focus").toBeFocused();
    await page.keyboard.press(key);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button, "keeps the focus").toBeFocused();
  }
});

test("Feature 007: with enough width, the name is plain text again", async ({ page }) => {
  await openPlan(page);
  const button = buttonFor(page, MEDIUM);
  await button.tap();
  await expect(button).toHaveAttribute("aria-expanded", "true");

  await setWidth(page, 900);
  await expect(button).toHaveCount(0);
  await expect(inPlan(page, MEDIUM)).toHaveText(MEDIUM);
  expect(await isComplete(page, MEDIUM)).toBe(true);
  await expect(buttonFor(page, WORD_200), "still too long").toBeVisible();

  await setWidth(page, 390);
  await expect(button, "shortened again, and closed").toHaveAttribute("aria-expanded", "false");
});

test("Feature 007: on a computer a name is never a button", async ({ page }) => {
  await openPlan(page);
  await expect(buttonFor(page, WORD_200)).toBeVisible();
  await setWidth(page, 1280);
  await expect(buttonFor(page, WORD_200)).toHaveCount(0);

  for (const path of ["/plan", "/dashboard", "/commitments"]) {
    await page.goto(path);
    await expect(page.locator(".app-content .amt").first()).toBeVisible();
    await expect(page.locator(".app-content [aria-expanded]"), path).toHaveCount(0);
  }
});

test("Feature 007: names of categories and sections open too", async ({ page }) => {
  await setWidth(page, 320);
  for (const [path, place] of [
    ["/dashboard", ".ui-list-row__name"],
    ["/plan", ".ui-card__header .name"],
    ["/commitments", ".ui-card__header .name"],
  ] as const) {
    await page.goto(path);
    const button = page.locator(place).getByRole("button", { name: CATEGORY, exact: true });
    await expect(button, path).toHaveAttribute("aria-expanded", "false");
    await button.tap();
    await expect(button, path).toHaveAttribute("aria-expanded", "true");
  }
});
