import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import {
  createLayoutWorkspace,
  LONG_DESCRIPTION,
  NAME_200,
  NAME_30,
  NAME_30_WORDS,
  signInWith,
  WORD_200,
  type LayoutWorkspace,
} from "../support/months.js";

/**
 * Feature 007, User Story 3: every entry of the commitment list shows
 * everything and opens with one tap (FR-003, FR-005, FR-006, FR-019, FR-020).
 */

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.describe.configure({ mode: "parallel" });

let workspace: LayoutWorkspace;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  workspace = await createLayoutWorkspace(request);
  await request.dispose();
});

test.beforeEach(async ({ page }) => {
  await signInWith(page, workspace);
});

async function openList(page: Page): Promise<void> {
  await page.goto("/commitments");
  await expect(page.locator(".ui-list-row").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const entry = (page: Page, name: string): Locator =>
  page
    .locator(".ui-list-row")
    .filter({ has: page.locator(".ui-list-row__name").getByText(name, { exact: true }) });

/** Where the text of a part is drawn, measured from the corner of its entry. */
async function textIn(row: Locator, selector: string) {
  return row.evaluate((element, part) => {
    const target = element.querySelector(part);
    if (target === null) throw new Error(`no ${part} in the entry`);
    const range = document.createRange();
    range.selectNodeContents(target);
    const text = range.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return {
      left: text.left - box.left,
      right: text.right - box.left,
      top: text.top - box.top,
      bottom: text.bottom - box.top,
    };
  }, selector);
}

for (const width of [320, 390]) {
  test(`Feature 007: at ${String(width)} pixels, name, rhythm and amount are always at the same place`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await openList(page);
    const names = ["Gehalt", NAME_30, NAME_30_WORDS, NAME_200, WORD_200, "Notgroschen"];
    const places = [];
    for (const name of names) {
      const row = entry(page, name);
      await expect(row).toBeVisible();
      const title = await textIn(row, ".ui-list-row__name");
      const rhythm = await textIn(row, ".ui-row-end__detail");
      const amount = await textIn(row, ".amt");
      expect(title.bottom, "the name is alone on the first line").toBeLessThanOrEqual(rhythm.top);
      expect(rhythm.right, "rhythm left, amount right").toBeLessThan(amount.left);
      expect(rhythm.top, "on the same line").toBeLessThan(amount.bottom);
      expect(rhythm.bottom, "on the same line").toBeGreaterThan(amount.top);
      places.push(
        [title.left, title.top, rhythm.left, rhythm.top, amount.right, amount.top].map(Math.round),
      );
    }
    for (const [index, place] of places.entries()) {
      expect(place, names[index]?.slice(0, 30)).toEqual(places[0]);
    }
  });
}

test("Feature 007: the mark is beside the deadline and takes nothing from the name", async ({
  page,
}) => {
  await openList(page);
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const row = entry(page, NAME_30);
    const mark = await textIn(row, ".pill");
    const deadline = await textIn(row, ".commitment-deadline > span:first-child");
    const where = `at ${String(width)} pixels`;
    expect(mark.left, `${where}: to the right of the deadline`).toBeGreaterThan(deadline.right);
    expect(mark.top, `${where}: on its line`).toBeLessThan(deadline.bottom);
    expect(mark.bottom, `${where}: on its line`).toBeGreaterThan(deadline.top);
    const complete = await row
      .getByText(NAME_30, { exact: true })
      .evaluate((node) => node.scrollWidth <= node.clientWidth);
    expect(complete, `${where}: the name is complete`).toBe(true);
  }
});

test("Feature 007: accounts, deadline and the complete description can be read", async ({
  page,
}) => {
  await openList(page);
  const row = entry(page, NAME_30);
  await expect(row.getByText(NAME_30_WORDS)).toBeVisible();
  await expect(row.locator(".commitment-deadline > span:first-child")).toContainText(
    "Kündigungsfrist: ",
  );
  const description = row.getByText(LONG_DESCRIPTION, { exact: true });
  await expect(description).toBeVisible();
  const inside = await description.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const text = range.getBoundingClientRect();
    const box = node.closest(".ui-list-row")?.getBoundingClientRect();
    return (
      box !== undefined &&
      text.left >= box.left &&
      text.right <= box.right &&
      text.bottom <= box.bottom &&
      node.scrollWidth <= node.clientWidth + 1
    );
  });
  expect(inside).toBe(true);
});

for (const corner of ["top left", "bottom right"] as const) {
  test(`Feature 007: a tap at the ${corner} of an entry opens the commitment`, async ({ page }) => {
    await openList(page);
    const row = entry(page, NAME_30);
    await row.evaluate((node) => {
      node.scrollIntoView({ block: "center" });
    });
    await expect(row.locator(".ui-icon"), "a sign shows that it opens").toBeVisible();
    const box = await row.boundingBox();
    if (box === null) throw new Error("the entry is not drawn");
    await page.touchscreen.tap(
      corner === "top left" ? box.x + 3 : box.x + box.width - 3,
      corner === "top left" ? box.y + 3 : box.y + box.height - 4,
    );
    await expect(page).toHaveURL(new RegExp(`/commitments/${workspace.commitmentId}$`));
  });
}

test("Feature 007: an entry is one target, named after the commitment", async ({ page }) => {
  await openList(page);
  const row = entry(page, NAME_30);
  await expect(row.locator("a, button, [tabindex]")).toHaveCount(1);
  await expect(row.getByRole("link")).toHaveAccessibleName(`${NAME_30} Bearbeiten`);
  // The keyboard shows which entry it is on, all around it.
  await row.getByRole("link").focus();
  const [link, whole] = [await row.getByRole("link").boundingBox(), await row.boundingBox()];
  expect(link?.width).toBeGreaterThanOrEqual((whole?.width ?? Infinity) - 1);
  expect(link?.height).toBeGreaterThanOrEqual((whole?.height ?? Infinity) - 2);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/commitments/${workspace.commitmentId}$`));
});

for (const name of [NAME_200, WORD_200]) {
  test(`Feature 007: the page that opens shows all of "${name.slice(0, 12)}…"`, async ({
    page,
  }) => {
    await openList(page);
    await entry(page, name).getByRole("link").tap();
    await expect(page.locator("form").first()).toBeVisible();
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      const complete = page.locator(".app-content p").getByText(name, { exact: true });
      await expect(complete).toBeVisible();
      const box = await complete.boundingBox();
      const form = await page.locator("form").first().boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0), "above the form").toBeLessThanOrEqual(
        form?.y ?? 0,
      );
      const cut = await complete.evaluate((node) => node.scrollWidth > node.clientWidth + 1);
      expect(cut, `cut off at ${String(width)} pixels`).toBe(false);
    }
    await expectNoSeriousA11yViolations(page, "the complete name above the form");

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator(".app-content p").getByText(name, { exact: true })).toBeHidden();
  });
}

test("Feature 007: a name of up to 30 letters is not repeated above the form", async ({ page }) => {
  await page.goto(`/commitments/${workspace.commitmentId}`);
  await expect(page.locator("form").first()).toBeVisible();
  // Not in the page at all, apart from the category of the same name in its list.
  await expect(page.locator(".app-content p").getByText(NAME_30, { exact: true })).toHaveCount(0);
});

test("Feature 007: on a computer the link is still called Bearbeiten", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openList(page);
  const links = page.locator(".ui-list-row").getByRole("link");
  for (const link of await links.all()) {
    await expect(link).toHaveAccessibleName("Bearbeiten");
    await expect(link).toHaveText(/Bearbeiten/);
  }
  await expect(page.locator(".ui-list-row").locator(".ui-icon").first()).toBeHidden();
});
