import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { registerAndConfirm } from "../support/account.js";
import { openMenu } from "../support/layout.js";
import { createDistinctMonths, signInWith } from "../support/months.js";

/**
 * T032 (retroactive): Monthly plan page (/plan).
 *
 * Verifies:
 * - The plan page shows individual commitment lines (not just category totals)
 * - Month navigation works
 * - Switching presentation (cash ↔ smoothed) changes the view
 * - Axe scan
 */

function today(): string {
  const d = new Date();
  return `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

async function setup(page: Page, label: string): Promise<void> {
  await registerAndConfirm(page, {
    prefix: "plan",
    label,
    displayName: "Plan Test",
  });

  await page.goto("/settings/accounts");
  await page.locator("form").getByLabel("Name", { exact: true }).fill("Girokonto");
  await page.getByRole("button", { name: "Konto hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Girokonto" })).toBeVisible();

  await page.goto("/settings/categories");
  await page.locator("form").getByLabel("Name", { exact: true }).fill("Wohnen");
  await page.locator("form").getByLabel("Richtung").selectOption({ label: "Ausgabe" });
  await page.getByRole("button", { name: "Kategorie hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Wohnen" })).toBeVisible();

  // Create two commitments so we can verify line-level display
  for (const [name, amount] of [
    ["Miete", "950,00"],
    ["Strom", "80,00"],
  ] as [string, string][]) {
    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Kategorie").selectOption({ label: "Wohnen" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill(amount);
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");
  }
}

test.describe("Feature 003: monthly plan page", () => {
  test("plan page shows individual commitment lines grouped by category", async ({ page }) => {
    await setup(page, "lines");
    await page.goto("/plan");

    // Both commitments should appear as individual lines
    await expect(page.getByText("Miete")).toBeVisible();
    await expect(page.getByText("Strom")).toBeVisible();

    // And their amounts
    await expect(page.getByText("950,00").first()).toBeVisible();
    await expect(page.getByText("80,00").first()).toBeVisible();
  });

  test("month navigation works on the plan page", async ({ page }) => {
    await setup(page, "nav");
    await page.goto("/plan");

    // The current month should be shown
    const monthLabel = page.getByTestId("month-label");
    await expect(monthLabel).toBeVisible();
    const currentMonth = (await monthLabel.textContent()) ?? "";
    expect(currentMonth.length).toBeGreaterThan(0);

    // Navigate to previous month
    await page.getByRole("button", { name: "Vorheriger Monat" }).click();
    const prevMonth = (await monthLabel.textContent()) ?? "";

    // The month label should have changed
    expect(prevMonth).not.toBe(currentMonth);

    // Commitments started this month — previous month should show no expenses
    // (they're not active yet). Income section also wouldn't show.
    // Just verify navigation worked without an error.
    await expect(page).not.toHaveURL(/error/);
  });

  test("presentation toggle changes the view between cash and smoothed", async ({ page }) => {
    await setup(page, "toggle");
    await page.goto("/plan");

    const cashBtn = page.getByRole("button", { name: "Kassenwirksam" });
    const smoothedBtn = page.getByRole("button", { name: "Geglättet" });

    // Cash is default
    await expect(cashBtn).toHaveAttribute("aria-pressed", "true");
    await expect(smoothedBtn).toHaveAttribute("aria-pressed", "false");

    // Switch to smoothed
    await smoothedBtn.click();
    await expect(smoothedBtn).toHaveAttribute("aria-pressed", "true");
    await expect(cashBtn).toHaveAttribute("aria-pressed", "false");

    // Hint text should appear for smoothed
    // (the same hint from the dashboard namespace)
    const hint = page.locator(".presentation-hint");
    await expect(hint).toBeVisible();
  });

  test("plan page is reachable via sidebar Monatsplan link", async ({ page }) => {
    await setup(page, "sidebar");
    await page.goto("/dashboard");

    await openMenu(page);
    await page.locator(".app-sidebar__link", { hasText: "Monatsplan" }).click();
    await expect(page).toHaveURL(/\/plan/);
  });

  test("axe scan: monthly plan page with data", async ({ page }) => {
    await setup(page, "axe");
    await page.goto("/plan");
    await expect(page.getByText("Miete")).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });

  test("axe scan: smoothed view with a commitment that is not due", async ({ page, request }) => {
    // "Versicherung" is quarterly and due this month, so next month it carries
    // the "∼ geglättet" badge, which the cash view never shows (feature 004, FR-013).
    await signInWith(page, await createDistinctMonths(request));
    await page.goto("/plan");
    await page.getByRole("button", { name: "Geglättet" }).click();
    await page.getByRole("button", { name: "Nächster Monat" }).click();

    await expect(page.locator(".ui-list-row").getByText("∼ geglättet")).toBeVisible();
    await expectNoSeriousA11yViolations(page, "/plan, smoothed");
  });
});
