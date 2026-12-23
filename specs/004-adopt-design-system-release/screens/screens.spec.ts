import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";
import { registerAndConfirm } from "../../../apps/web/tests/support/account.js";
import { firstOfMonth } from "../../../apps/web/tests/support/amount-entry.js";

/**
 * Takes every screen once, with made-up data only (research R15). The owner
 * compares two labels side by side; nothing here asserts how a screen looks.
 */

const label = process.env.SCREENS_LABEL;
const outDir = join(import.meta.dirname, "out");

async function shot(page: Page, project: string, name: string): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.screenshot({
    path: join(outDir, label ?? "unlabelled", project, `${name}.png`),
    fullPage: true,
    animations: "disabled",
  });
}

async function addAccount(page: Page, name: string): Promise<void> {
  await page.goto("/settings/accounts");
  await page.locator("form").getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Konto hinzufügen" }).click();
  await expect(page.getByRole("cell", { name })).toBeVisible();
}

async function addCategory(page: Page, name: string, direction: "Ausgabe" | "Einnahme") {
  await page.goto("/settings/categories");
  await page.locator("form").getByLabel("Name", { exact: true }).fill(name);
  await page.locator("form").getByLabel("Richtung").selectOption({ label: direction });
  await page.getByRole("button", { name: "Kategorie hinzufügen" }).click();
  await expect(page.getByRole("cell", { name })).toBeVisible();
}

async function addCommitment(
  page: Page,
  c: {
    name: string;
    category: string;
    amount: string;
    income?: boolean;
    target?: string;
    deadline?: string;
    description?: string;
  },
): Promise<void> {
  await page.goto("/commitments/new");
  if (c.income) await page.getByLabel("Richtung").selectOption({ label: "Einnahme" });
  await page.locator("form").getByLabel("Name", { exact: true }).fill(c.name);
  await page.getByLabel("Kategorie").selectOption({ label: c.category });
  await page.getByLabel("Startdatum").fill(firstOfMonth(-2));
  await page.getByLabel("Betrag in Euro").fill(c.amount);
  if (c.target) await page.getByLabel("Zielkonto (optional)").selectOption({ label: c.target });
  if (c.deadline) await page.getByLabel("Kündigungsfrist (optional)").fill(c.deadline);
  if (c.description) await page.getByLabel("Beschreibung (optional)").fill(c.description);
  await page.getByRole("button", { name: "Verpflichtung anlegen" }).click();
  await page.waitForURL("**/commitments");
}

test("every screen, before or after a change", async ({ page }, testInfo) => {
  test.skip(!label, "Set SCREENS_LABEL, for example before-main");
  test.setTimeout(300_000);
  const project = testInfo.project.name;

  for (const [name, path] of [
    ["01-sign-in", "/sign-in"],
    ["02-register", "/register"],
    ["03-confirm", "/confirm"],
  ] as const) {
    await page.goto(path);
    await shot(page, project, name);
  }

  await registerAndConfirm(page, {
    prefix: "screens",
    label: project,
    displayName: "Erika Muster",
  });
  await addAccount(page, "Girokonto");
  await addAccount(page, "Tagesgeldkonto");
  await addCategory(page, "Wohnen und Nebenkosten", "Ausgabe");
  await addCategory(page, "Sparen", "Ausgabe");
  await addCategory(page, "Gehalt", "Einnahme");
  await addCommitment(page, {
    name: "Gehalt",
    category: "Gehalt",
    amount: "3.200,00",
    income: true,
  });
  await addCommitment(page, {
    name: "Warmmiete",
    category: "Wohnen und Nebenkosten",
    amount: "1.150,00",
  });
  await addCommitment(page, {
    name: "Stromvertrag Stadtwerke",
    category: "Wohnen und Nebenkosten",
    amount: "84,50",
    deadline: firstOfMonth(4),
    description: "Abschlag, Zählerstand im Januar melden",
  });
  await addCommitment(page, {
    name: "Notgroschen",
    category: "Sparen",
    amount: "250,00",
    target: "Tagesgeldkonto",
  });

  for (const [name, path] of [
    ["04-dashboard", "/dashboard"],
    ["05-plan", "/plan"],
    ["06-commitments", "/commitments"],
    ["07-commitment-new", "/commitments/new"],
    ["09-transfers", "/transfers"],
    ["10-settings-accounts", "/settings/accounts"],
    ["11-settings-categories", "/settings/categories"],
    ["12-settings-data", "/settings/data"],
  ] as const) {
    await page.goto(path);
    await shot(page, project, name);
  }

  await page.goto("/commitments");
  await page.locator(".cl-row").filter({ hasText: "Warmmiete" }).getByRole("link").first().click();
  await page.waitForURL(/\/commitments\/[0-9a-f-]{36}$/);
  await shot(page, project, "08-commitment-detail");
});
