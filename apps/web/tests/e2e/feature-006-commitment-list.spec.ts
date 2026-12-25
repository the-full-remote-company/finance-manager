import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { firstOfMonth } from "../support/amount-entry.js";
import { createWorkspace, signInWith } from "../support/months.js";

/**
 * Feature 006, User Story 3 (FR-009): the list shows the notice deadline and
 * the complete description. At a computer's width, unless a test says otherwise.
 */

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
});

async function openList(
  page: Page,
  label: string,
  details: { noticeDeadline?: string; description?: string },
): Promise<Locator> {
  const workspace = await createWorkspace(page.request, label);
  await workspace.create("commitments.create", {
    name: "Strom",
    direction: "expense",
    kind: "expense",
    categoryId: await workspace.create("categories.create", {
      name: "Wohnen",
      direction: "expense",
    }),
    sourceAccountId: await workspace.create("accounts.create", { name: "Girokonto" }),
    rhythm: "monthly",
    startDate: firstOfMonth(0),
    initialAmount: { minor: "8000", currency: "EUR" },
    ...details,
  });
  await signInWith(page, workspace);
  await page.goto("/commitments");
  const row = page.locator(".ui-list-row").filter({ hasText: "Strom" });
  await expect(row).toBeVisible();
  return row;
}

/** The text itself, not its box: nothing of it is cut off or reaches outside. */
async function expectInsideList(page: Page, element: Locator): Promise<void> {
  const list = await page.locator(".ui-card").boundingBox();
  const text = await element.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const { left, right, top, bottom } = range.getBoundingClientRect();
    return { left, right, top, bottom, cutOff: node.scrollWidth > node.clientWidth + 1 };
  });
  if (list === null) throw new Error("the list has no box");
  expect(text.cutOff, "cut off at the side").toBe(false);
  expect(text.left).toBeGreaterThanOrEqual(list.x);
  expect(text.right).toBeLessThanOrEqual(list.x + list.width);
  expect(text.top).toBeGreaterThanOrEqual(list.y);
  expect(text.bottom).toBeLessThanOrEqual(list.y + list.height);
}

const SENTENCE = "Automatische Verlängerung um ein Jahr, wenn nicht vorher gekündigt wird. ";

for (const [label, description] of [
  ["2,000 characters", SENTENCE.repeat(40).slice(0, 1999) + "."],
  ["a very long word", `Vertragsnummer ${"A1B2C3D4".repeat(40)} im Kundenkonto`],
] as const) {
  test(`Feature 006: a description with ${label} is completely visible`, async ({ page }) => {
    const row = await openList(page, "description", { description });

    const shown = row.getByText(description, { exact: true });
    await expect(shown).toBeVisible();
    await expectInsideList(page, shown);

    // What stands beside it keeps its place.
    await expectInsideList(page, row.locator(".amt"));
    await expectInsideList(page, row.getByRole("link", { name: "Bearbeiten" }));
    await expectNoSeriousA11yViolations(page, "the description", ".ui-list-row__details");
  });
}

test("Feature 006: a deadline far away is shown, without a warning", async ({ page }) => {
  const year = new Date().getFullYear() + 2;
  const row = await openList(page, "deadline", { noticeDeadline: `${String(year)}-03-15` });

  await expect(row.getByText(`Kündigungsfrist: 15.3.${String(year)}`)).toBeVisible();
  await expect(row.getByText("Frist endet bald")).toHaveCount(0);
  await expectNoSeriousA11yViolations(page, "the deadline", ".ui-list-row__details");

  // Under the mouse pointer the row gets darker.
  await row.hover();
  await expectNoSeriousA11yViolations(page, "the deadline while hovered", ".ui-list-row__details");
});

test("Feature 006: a row without deadline and description stays as it was", async ({ page }) => {
  const row = await openList(page, "plain", {});

  await expect(row.locator(".ui-list-row__main")).toHaveText("StromGirokonto");
});

// Replaces "the new lines do not stretch the row", a height limit that held
// until the phone layout was repaired (feature 007, FR-028).
for (const width of [375, 412, 768]) {
  test(`Feature 007: at ${String(width)} pixels the complete description is readable`, async ({
    page,
  }) => {
    const description = SENTENCE.repeat(5).trim();
    const year = new Date().getFullYear() + 2;
    const row = await openList(page, "narrow", {
      noticeDeadline: `${String(year)}-03-15`,
      description,
    });
    await page.setViewportSize({ width, height: 800 });

    const shown = row.locator(".commitment-description");
    await expect(shown).toHaveText(description);
    await expect(shown).toBeVisible();
    const deadline = row.getByText(`Kündigungsfrist: 15.3.${String(year)}`);
    await expect(deadline).toBeVisible();
    for (const element of [
      shown,
      deadline,
      row.getByText("Strom", { exact: true }),
      row.locator(".amt"),
      row.getByRole("link", { name: "Bearbeiten" }),
    ]) {
      await expectInsideList(page, element);
    }

    // Wrapped between the words, not one letter per line.
    const brokenWords = await shown.evaluate((node) => {
      const text = node.firstChild;
      if (text === null) return ["no text"];
      return [...(text.textContent ?? "").matchAll(/\S+/g)]
        .filter((word) => {
          const range = document.createRange();
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          return range.getClientRects().length > 1;
        })
        .map((word) => word[0]);
    });
    expect(brokenWords).toEqual([]);
  });
}

test.describe("west of Greenwich", () => {
  test.use({ timezoneId: "America/New_York" });

  test("Feature 006: the deadline does not move to the day before", async ({ page }) => {
    const year = new Date().getFullYear() + 2;
    const row = await openList(page, "timezone", { noticeDeadline: `${String(year)}-01-01` });

    await expect(row.getByText(`Kündigungsfrist: 1.1.${String(year)}`)).toBeVisible();
  });
});
