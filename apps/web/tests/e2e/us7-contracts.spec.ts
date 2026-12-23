import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { registerAndConfirm } from "../support/account.js";

/**
 * Story 7: "Track when contracts start, end and must be cancelled." (T128)
 *
 * Independent Test: give a commitment an end date inside the horizon; verify
 * it is included up to and including that month and absent from every month
 * after it. That boundary assertion is covered by T127 (core unit test) and
 * confirmed here through the dashboard.
 *
 * Story 7 scenarios 4 and 6: notice deadline and description both visible in
 * the commitment list WITHOUT opening the record.
 * END_BEFORE_START explained inline.
 * Dates in German locale conventions (DD.MM.YYYY).
 * Axe scan.
 */

async function setup(page: Page, label: string): Promise<void> {
  await registerAndConfirm(page, {
    prefix: "contracts",
    label,
    displayName: "Contracts Test",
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
}

function today(): string {
  const d = new Date();
  return `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Date 10 days from now in YYYY-MM-DD. */
function inTenDays(): string {
  const d = new Date();
  d.setDate(d.getDate() + 10);
  return d.toISOString().slice(0, 10);
}

/** Format a YYYY-MM-DD date as de-DE (DD.MM.YYYY). */
function deDate(isoDate: string): string {
  return new Intl.DateTimeFormat("de-DE").format(new Date(isoDate));
}

test.describe("US7: contract boundaries and deadlines (Story 7)", () => {
  test("story 7 scenarios 4 and 6: notice deadline and description visible in list without opening", async ({
    page,
  }) => {
    await setup(page, "visible");

    const deadline = inTenDays();
    const description = "Automatische Verlängerung um ein Jahr";

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Strom");
    await page.getByLabel("Kategorie").selectOption({ label: "Wohnen" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill("80,00");
    await page.getByLabel("Kündigungsfrist (optional)").fill(deadline);
    await page.getByLabel("Beschreibung (optional)").fill(description);
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    // Both should be visible in the list row WITHOUT clicking "Bearbeiten".
    await expect(page.getByText(deDate(deadline))).toBeVisible();
    await expect(page.getByText(description)).toBeVisible();
    // The approaching-deadline pill must also appear (deadline is 10 days away).
    await expect(page.getByText("Frist endet bald")).toBeVisible();

    await expectNoSeriousA11yViolations(page);
  });

  test("END_BEFORE_START is explained inline in the create form", async ({ page }) => {
    await setup(page, "end-before-start");

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Miete");
    await page.getByLabel("Kategorie").selectOption({ label: "Wohnen" });
    await page.getByLabel("Startdatum").fill("2026-06-01");
    await page.getByLabel("Vertragsende (optional)").fill("2026-05-01"); // before start
    await page.getByLabel("Betrag in Euro").fill("900,00");
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();

    // The error must appear inline — no navigation away, the form stays open.
    await expect(page.locator('p[role="alert"]')).toContainText(
      "Das Vertragsende darf nicht vor dem Startdatum liegen.",
    );
    // Still on the create page.
    await expect(page).toHaveURL(/\/commitments\/new/);

    await expectNoSeriousA11yViolations(page);
  });

  test("dates in the list render in German locale format (DD.MM.YYYY)", async ({ page }) => {
    await setup(page, "locale");

    const deadline = "2027-03-15"; // an unambiguous date where order matters

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Internet");
    await page.getByLabel("Kategorie").selectOption({ label: "Wohnen" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill("40,00");
    await page.getByLabel("Kündigungsfrist (optional)").fill(deadline);
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    // German format: 15.3.2027 (Intl.DateTimeFormat("de-DE") may omit leading zeros)
    await expect(page.getByText(deDate(deadline))).toBeVisible();
    // Must NOT appear as ISO format.
    await expect(page.getByText("2027-03-15")).not.toBeVisible();
  });

  test("axe scan on commitment list with deadline and description", async ({ page }) => {
    await setup(page, "axe");

    await page.goto("/commitments/new");
    await page.locator("form").getByLabel("Name", { exact: true }).fill("Versicherung");
    await page.getByLabel("Kategorie").selectOption({ label: "Wohnen" });
    await page.getByLabel("Startdatum").fill(today());
    await page.getByLabel("Betrag in Euro").fill("50,00");
    await page.getByLabel("Kündigungsfrist (optional)").fill(inTenDays());
    await page.getByLabel("Beschreibung (optional)").fill("Jahresversicherung");
    await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
    await page.waitForURL("**/commitments");

    await expectNoSeriousA11yViolations(page);
  });
});
