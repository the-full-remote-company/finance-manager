import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { registerAndConfirm } from "../support/account.js";

/**
 * Story 6, Independent Test: "Create three commitments targeting the same
 * destination account and one targeting another. Verify the transfer view lists
 * two destinations with correct sums for the selected month." (T122)
 */

function currentMonthStartDate(): string {
  const now = new Date();
  return `${String(now.getFullYear()).padStart(4, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

async function registerFreshUser(page: Page, label: string): Promise<void> {
  await registerAndConfirm(page, {
    prefix: "transfers",
    label,
    displayName: "Transfers Test",
  });
}

test.describe("US6: know what to transfer between accounts (Story 6)", () => {
  test("two-destination fixture: each destination appears once with correct sums", async ({
    page,
  }) => {
    await registerFreshUser(page, "two-dest");

    const date = currentMonthStartDate();

    // Create accounts
    await page.goto("/settings/accounts");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Girokonto");
    await page.getByRole("button", { name: "Konto hinzufügen" }).click();
    await expect(page.getByRole("cell", { name: "Girokonto" })).toBeVisible();

    await page.locator("form").getByLabel("Name", { exact: true }).fill("Depot");
    await page.getByRole("button", { name: "Konto hinzufügen" }).click();
    await expect(page.getByRole("cell", { name: "Depot" })).toBeVisible();

    await page.locator("form").getByLabel("Name", { exact: true }).fill("Sparkasse");
    await page.getByRole("button", { name: "Konto hinzufügen" }).click();
    await expect(page.getByRole("cell", { name: "Sparkasse" })).toBeVisible();

    // Create category
    await page.goto("/settings/categories");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Sparen");
    await page.locator("form").getByLabel("Richtung").selectOption({ label: "Ausgabe" });
    await page.getByRole("button", { name: "Kategorie hinzufügen" }).click();
    await expect(page.getByRole("cell", { name: "Sparen" })).toBeVisible();

    // Create three commitments to Depot and one to Sparkasse
    for (const [name, amount, dest] of [
      ["ETF A", "100,00", "Depot"],
      ["ETF B", "200,00", "Depot"],
      ["ETF C", "300,00", "Depot"],
      ["Festgeld", "400,00", "Sparkasse"],
    ] as [string, string, string][]) {
      await page.goto("/commitments/new");
      await page.locator("form").getByLabel("Name", { exact: true }).fill(name);
      await page.getByLabel("Kategorie").selectOption({ label: "Sparen" });
      await page.getByLabel("Startdatum").fill(date);
      await page.getByLabel("Betrag in Euro").fill(amount);
      await page.getByLabel("Zielkonto (optional)").selectOption({ label: dest });
      await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
      await page.waitForURL("**/commitments");
    }

    // Open the transfers page
    await page.goto("/transfers");

    // Two destination sections
    await expect(page.getByRole("heading", { name: "Depot" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sparkasse" })).toBeVisible();

    // Depot: sum of 100 + 200 + 300 = 600,00 €
    // Sparkasse: 400,00 €
    // The amounts are rendered by the Amount component, which formats in de-DE
    await expect(page.getByText("600,00").first()).toBeVisible();
    await expect(page.getByText("400,00").first()).toBeVisible();

    // Axe scan
    await expectNoSeriousA11yViolations(page);
  });

  test("story 6 scenario 5: empty state when no commitment routes anywhere", async ({ page }) => {
    await registerFreshUser(page, "empty");

    const date = currentMonthStartDate();

    await page.goto("/settings/accounts");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Girokonto");
    await page.getByRole("button", { name: "Konto hinzufügen" }).click();
    await expect(page.getByRole("cell", { name: "Girokonto" })).toBeVisible();

    await page.goto("/settings/categories");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Miete");
    await page.locator("form").getByLabel("Richtung").selectOption({ label: "Ausgabe" });
    await page.getByRole("button", { name: "Kategorie hinzufügen" }).click();
    await expect(page.getByRole("cell", { name: "Miete" })).toBeVisible();

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Warmmiete");
    await page.getByLabel("Kategorie").selectOption({ label: "Miete" });
    await page.getByLabel("Startdatum").fill(date);
    await page.getByLabel("Betrag in Euro").fill("950,00");
    // No transfer destination selected
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    await page.goto("/transfers");

    await expect(page.getByTestId("transfers-empty")).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });

  test("axe scan on empty transfers page (no data at all)", async ({ page }) => {
    await registerFreshUser(page, "axe-empty");
    await page.goto("/transfers");
    await expectNoSeriousA11yViolations(page);
  });
});
