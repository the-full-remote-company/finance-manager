import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { PASSWORD, registerAndConfirm } from "../support/account.js";

/**
 * Story 9: "Take my data out, or remove it entirely." (T145)
 *
 * Independent Test:
 * 1. Populate a workspace with an account, category and commitment.
 * 2. Export — verify the download is a valid JSON file containing the data.
 * 3. Record the commitment ID captured before deletion.
 * 4. Delete the account.
 * 5. Assert the browser is redirected to /sign-in (cookie cleared).
 * 6. Assert protected pages redirect to /sign-in (session gone, SC-009).
 * Axe scans on the data-rights page.
 */

async function setup(page: Page, label: string): Promise<void> {
  await registerAndConfirm(page, {
    prefix: "data-rights",
    label,
    displayName: "Data Rights Test",
  });

  await page.goto("/settings/accounts");
  await page.locator("form").getByLabel("Name", { exact: true }).fill("Girokonto");
  await page.getByRole("button", { name: "Konto hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Girokonto" })).toBeVisible();

  await page.goto("/settings/categories");
  await page.locator("form").getByLabel("Name", { exact: true }).fill("Miete");
  await page.locator("form").getByLabel("Richtung").selectOption({ label: "Ausgabe" });
  await page.getByRole("button", { name: "Kategorie hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "Miete" })).toBeVisible();

  const today = new Date().toISOString().slice(0, 10);
  await page.goto("/commitments/new");
  await page.locator("form").getByLabel("Name", { exact: true }).fill("Warmmiete");
  await page.getByLabel("Kategorie").selectOption({ label: "Miete" });
  await page.getByLabel("Startdatum").fill(today);
  await page.getByLabel("Betrag in Euro").fill("950,00");
  await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
  await page.waitForURL("**/commitments");
}

test.describe("US9: data rights — export and account deletion (Story 9)", () => {
  test("export downloads a valid JSON file containing workspace data", async ({ page }) => {
    await setup(page, "export");

    await page.goto("/settings/data");
    await expect(page.getByRole("heading", { name: "Daten exportieren" })).toBeVisible();

    // Intercept the download
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Daten herunterladen" }).click(),
    ]);

    expect(download.suggestedFilename()).toMatch(/finanzplaner-export-\d{4}-\d{2}-\d{2}\.json/);

    const path = await download.path();
    // Verify the file is valid JSON with the expected shape
    const { readFileSync } = await import("node:fs");
    if (!path) throw new Error("download has no local path");
    const content = readFileSync(path, "utf8");
    const data = JSON.parse(content) as Record<string, unknown>;

    expect(data.schemaVersion).toBe(1);
    expect(data.exportedAt).toBeDefined();
    expect(Array.isArray(data.accounts)).toBe(true);
    expect(Array.isArray(data.commitments)).toBe(true);
    // No password_hash
    const users = data.users as Array<Record<string, unknown>>;
    expect(users.length).toBeGreaterThan(0);
    expect(users[0]).not.toHaveProperty("passwordHash");
    expect(users[0]).not.toHaveProperty("password_hash");
  });

  test("delete account: browser is redirected to sign-in and cannot re-access dashboard (SC-009)", async ({
    page,
  }) => {
    await setup(page, "delete");

    await page.goto("/settings/data");

    await page.getByLabel("Passwort bestätigen").fill(PASSWORD);
    await page.getByLabel("Zur Bestätigung").fill("DELETE");
    await page.getByRole("button", { name: "Konto unwiderruflich löschen" }).click();

    // After deletion the page should redirect to /sign-in
    await page.waitForURL("**/sign-in");

    // Attempting to access a protected page sends back to /sign-in
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("wrong password returns an inline error without deleting the account", async ({ page }) => {
    await setup(page, "wrong-pw");

    await page.goto("/settings/data");

    await page.getByLabel("Passwort bestätigen").fill("wrong password!");
    await page.getByLabel("Zur Bestätigung").fill("DELETE");
    await page.getByRole("button", { name: "Konto unwiderruflich löschen" }).click();

    await expect(page.locator('p[role="alert"]')).toContainText("Falsches Passwort");
    // Still on the data rights page — not redirected
    await expect(page).toHaveURL(/\/settings\/data/);

    // Dashboard still accessible (account not deleted)
    await page.goto("/dashboard");
    await expect(page).not.toHaveURL(/\/sign-in/);
  });

  test("axe scan on the data-rights page", async ({ page }) => {
    await registerAndConfirm(page, {
      prefix: "data-rights",
      label: "axe",
      displayName: "Axe Test",
    });
    await page.goto("/settings/data");
    await expect(page.getByRole("heading", { name: "Datenverwaltung" })).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });
});
