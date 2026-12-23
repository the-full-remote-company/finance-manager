import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { amountIn, firstOfMonth, overrides, storedAmounts } from "../support/amount-entry.js";
import { createWorkspace, monthAt, signInWith } from "../support/months.js";

/**
 * Feature 011: the owner replaces the charge of one due month in the form, and
 * "Geglättet" divides it over all months of that period (FR-008). Checked in a
 * month in which nothing is due, because only there the amount was wrong.
 */
async function showNextMonthSmoothed(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.getByRole("button", { name: "Geglättet" }).click();
  await page.getByTestId("month-nav").getByRole("button", { name: "Nächster Monat" }).click();
}

test("a single amount is spread over its period in the overview and the monthly plan", async ({
  page,
  request,
}) => {
  const workspace = await createWorkspace(request, "single-amount");
  const commitmentId = await workspace.create("commitments.create", {
    name: "Versicherung",
    direction: "expense",
    kind: "expense",
    categoryId: await workspace.create("categories.create", {
      name: "Wohnen",
      direction: "expense",
    }),
    sourceAccountId: await workspace.create("accounts.create", { name: "Girokonto" }),
    rhythm: "quarterly",
    anchorMonth: monthAt(0),
    startDate: firstOfMonth(0),
    initialAmount: { minor: "30000", currency: "EUR" },
  });
  await signInWith(page, workspace);

  await page.goto(`/commitments/${commitmentId}`);
  await page.locator("#override-month").selectOption(monthAt(0));
  await amountIn(overrides(page)).fill("600");
  await overrides(page).getByRole("button", { name: "Überschreiben" }).click();
  await expect(storedAmounts(overrides(page))).toHaveText(["Betrag -600,00 €"]);

  await showNextMonthSmoothed(page, "/dashboard");
  await expect(
    page.locator(".cat-row").filter({ hasText: "Wohnen" }).locator(".cat-row__amount"),
  ).toContainText("200,00");
  await expect(page.locator(".kpi-card__value").nth(1)).toContainText("200,00");
  await expectNoSeriousA11yViolations(page, "/dashboard, smoothed with a single amount");

  await showNextMonthSmoothed(page, "/plan");
  await expect(
    page.locator(".pl-row").filter({ hasText: "Versicherung" }).locator(".pl-row__amount"),
  ).toContainText("200,00");
  await expectNoSeriousA11yViolations(page, "/plan, smoothed with a single amount");
});
