import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { registerAndConfirm } from "../support/account.js";

/**
 * T031 (retroactive): Grouped commitment list.
 *
 * Verifies:
 * - Commitments are rendered in category sections (not a flat table)
 * - Income commitments appear under the Einnahmen section
 * - Expense commitments appear under their category name
 * - Transfer destination is shown in the subtitle
 * - Axe scan
 */

function today(): string {
  const d = new Date();
  return `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

async function setup(page: Page, label: string): Promise<void> {
  await registerAndConfirm(page, {
    prefix: "cl",
    label,
    displayName: "CL Test",
  });

  // Source account + destination account
  await page.goto("/settings/accounts");
  await page.locator("form").getByLabel("Name", { exact: true }).fill("Girokonto");
  await page.getByRole("button", { name: "Konto hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Girokonto" })).toBeVisible();

  await page.locator("form").getByLabel("Name", { exact: true }).fill("Depot");
  await page.getByRole("button", { name: "Konto hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Depot" })).toBeVisible();

  // Income category + expense category
  await page.goto("/settings/categories");
  await page.locator("form").getByLabel("Name", { exact: true }).fill("Gehalt");
  await page.locator("form").getByLabel("Richtung").selectOption({ label: "Einnahme" });
  await page.getByRole("button", { name: "Kategorie hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Gehalt" })).toBeVisible();

  await page.locator("form").getByLabel("Name", { exact: true }).fill("Sparen");
  await page.locator("form").getByLabel("Richtung").selectOption({ label: "Ausgabe" });
  await page.getByRole("button", { name: "Kategorie hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Sparen" })).toBeVisible();
}

test.describe("Feature 003: grouped commitment list", () => {
  test("income commitments appear in the Einnahmen section", async ({ page }) => {
    await setup(page, "income");

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Monatsgehalt");
    await page.getByLabel("Richtung").selectOption({ label: "Einnahme" });
    await page.getByLabel("Kategorie").selectOption({ label: "Gehalt" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill("3.000,00");
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    // The section header "EINNAHMEN" should be visible
    await expect(page.getByText("EINNAHMEN")).toBeVisible();
    // The commitment name should appear in the list
    await expect(page.getByText("Monatsgehalt")).toBeVisible();
  });

  test("expense commitments are grouped under their category name", async ({ page }) => {
    await setup(page, "expense");

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("ETF-Sparplan");
    await page.getByLabel("Kategorie").selectOption({ label: "Sparen" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill("200,00");
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    // Section header for the expense category
    await expect(page.getByText("SPAREN")).toBeVisible();
    await expect(page.getByText("ETF-Sparplan")).toBeVisible();
  });

  test("transfer destination appears in the subtitle as source → destination", async ({ page }) => {
    await setup(page, "transfer");

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Depot-Überweisung");
    await page.getByLabel("Kategorie").selectOption({ label: "Sparen" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill("150,00");
    await page.getByLabel("Zielkonto (optional)").selectOption({ label: "Depot" });
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    // Subtitle should show "Girokonto → Depot"
    await expect(page.getByText("Girokonto → Depot")).toBeVisible();
  });

  test("Neue Verpflichtung button is in the page header", async ({ page }) => {
    await setup(page, "button");
    await page.goto("/commitments");
    await expect(page.getByRole("link", { name: "Neue Verpflichtung" })).toBeVisible();
  });

  test("axe scan: grouped commitments list", async ({ page }) => {
    await setup(page, "axe");

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Axe Item");
    await page.getByLabel("Kategorie").selectOption({ label: "Sparen" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill("100,00");
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    await expectNoSeriousA11yViolations(page);
  });
});
