import { expect, type Locator, type Page } from "@playwright/test";
import { registerAndConfirm } from "./account.js";

/**
 * What the specs of feature 005 share: an account with one commitment, the
 * three amount forms by name, and the two ways text gets into a field.
 *
 * Screens are opened by address, never through the navigation: these specs are
 * about amounts and must not fail for a reason that belongs to the app shell.
 */

/** "2026-12-01" → the first of the month `offset` months from now. */
export function firstOfMonth(offset = 0): string {
  const now = new Date();
  const total = now.getFullYear() * 12 + now.getMonth() + offset;
  const month = String((total % 12) + 1).padStart(2, "0");
  return `${String(Math.floor(total / 12)).padStart(4, "0")}-${month}-01`;
}

/** An account with one bank account and one expense category, via the UI. */
export async function setUpWorkspace(page: Page, label: string): Promise<void> {
  await registerAndConfirm(page, { prefix: "entry", label, displayName: "Amount Entry Test" });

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

/** Opens the form for a new commitment and fills everything but the amount. */
export async function openNewCommitment(page: Page, name: string): Promise<void> {
  await page.goto("/commitments/new");
  await page.getByLabel("Kategorie").selectOption({ label: "Wohnen" });
  await page.locator("form").getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Startdatum").fill(firstOfMonth(-1));
}

export function newCommitmentAmount(page: Page): Locator {
  return page.getByLabel("Betrag in Euro");
}

export async function saveNewCommitment(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
}

/** The stored amount of a commitment, as the list shows it. */
export function listedAmount(page: Page, name: string): Locator {
  return page.locator(".ui-list-row").filter({ hasText: name }).locator(".amt");
}

/** Creates a commitment of 80,00 € starting last month and opens its page. */
export async function openExistingCommitment(page: Page, name = "Strom"): Promise<void> {
  await openNewCommitment(page, name);
  await newCommitmentAmount(page).fill("80,00");
  await saveNewCommitment(page);
  await page.waitForURL("**/commitments");
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.waitForURL(/\/commitments\/[0-9a-f-]{36}$/);
  await expect(history(page).locator(".ui-list-row")).toHaveCount(1);
}

/** The amount history, with the form that adds an amount from a date. */
export function history(page: Page): Locator {
  return page.getByRole("region", { name: "Betragshistorie" });
}

/** The single-month amounts, with the form that sets one. */
export function overrides(page: Page): Locator {
  return page.getByRole("region", { name: "Monatsüberschreibungen" });
}

export function amountIn(region: Locator): Locator {
  return region.getByRole("textbox", { name: "Betrag", exact: true });
}

export function storedAmounts(region: Locator): Locator {
  return region.locator(".ui-list-row .amt");
}

/**
 * Clicks, waits for the answer if a request goes out, and reloads. What the
 * page shows afterwards is what the database holds, not what the form still
 * remembers. A refused amount sends nothing, so waiting has an end.
 */
export async function submitAndReload(page: Page, button: Locator, path: RegExp): Promise<void> {
  const answered = page.waitForResponse(path, { timeout: 2_000 }).catch(() => null);
  await button.click();
  await answered;
  await page.reload();
}
