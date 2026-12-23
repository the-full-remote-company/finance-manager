import { expect, test, type Page } from "@playwright/test";
import { firstOfMonth } from "../../../apps/web/tests/support/amount-entry.js";
import {
  createWorkspace,
  monthAt,
  signInWith,
  type Workspace,
} from "../../../apps/web/tests/support/months.js";

/**
 * Takes or compares every page once, with made-up data only (research R13).
 * Which of the two, and how, is decided in screens.config.ts.
 *
 * The images show the current month and dates near today. They can only be
 * compared with images that were taken in the same month.
 */

async function createHousehold(workspace: Workspace): Promise<{ commitmentId: string }> {
  const account = (name: string, note?: string) =>
    workspace.create("accounts.create", note === undefined ? { name } : { name, note });
  const giro = await account("Girokonto", "Gehaltseingang und laufende Kosten");
  const savings = await account("Tagesgeldkonto");
  const shared = await account("Gemeinschaftskonto Haushalt", "Miete, Strom, Lebensmittel");
  const depot = await account("Depot");

  const category = (name: string, direction = "expense") =>
    workspace.create("categories.create", { name, direction });
  const salary = await category("Gehalt und Nebeneinkünfte", "income");
  const home = await category("Wohnen und Nebenkosten");
  const insurance = await category("Versicherungen");
  const mobility = await category("Mobilität");
  const leisure = await category("Freizeit und Abonnements");
  const saving = await category("Sparen und Vorsorge");

  const commitment = (name: string, categoryId: string, minor: string, more = {}) =>
    workspace.create("commitments.create", {
      name,
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: giro,
      rhythm: "monthly",
      startDate: firstOfMonth(-3),
      initialAmount: { minor, currency: "EUR" },
      ...more,
    });
  // Due this month: otherwise the pages differ in the views "cash" and "smoothed".
  const due = (rhythm: string) => ({ rhythm, anchorMonth: monthAt(0) });

  await commitment("Gehalt", salary, "345000", { direction: "income" });
  await commitment("Nebentätigkeit Volkshochschule", salary, "42050", { direction: "income" });
  const rent = await commitment("Warmmiete", home, "118000", {
    transferAccountId: shared,
    sharePercent: 60,
  });
  await commitment("Stromvertrag Stadtwerke", home, "8450", {
    transferAccountId: shared,
    noticeDeadline: firstOfMonth(1),
    description: "Abschlag, Zählerstand im Januar melden. Kundennummer liegt im Ordner Wohnung.",
  });
  await commitment("Internet und Festnetz", home, "3999");
  await commitment("Rundfunkbeitrag", home, "5508", due("quarterly"));
  await commitment("Berufsunfähigkeitsversicherung", insurance, "7820", {
    noticeDeadline: firstOfMonth(1),
  });
  await commitment("Privathaftpflicht", insurance, "6480", due("yearly"));
  await commitment("Kfz-Versicherung", insurance, "48960", {
    rhythm: "yearly",
    anchorMonth: monthAt(2),
  });
  await commitment("Deutschlandticket", mobility, "6300");
  await commitment("Fitnessstudio", leisure, "2990", { noticeDeadline: firstOfMonth(8) });
  await commitment("Tageszeitung digital", leisure, "1290");
  await commitment("Notgroschen", saving, "25000", { kind: "reserve", transferAccountId: savings });
  await commitment("Weltweiter Aktienfonds", saving, "30000", {
    kind: "reserve",
    transferAccountId: depot,
  });

  await workspace.create("amounts.add", {
    commitmentId: rent,
    effectiveFrom: firstOfMonth(0),
    amount: { minor: "121500", currency: "EUR" },
  });
  await workspace.create("overrides.set", {
    commitmentId: rent,
    month: monthAt(1),
    amount: { minor: "98000", currency: "EUR" },
  });
  return { commitmentId: rent };
}

/** Every list in an answer, sorted by the name of its entries. */
function sortedByName(value: unknown): unknown {
  if (Array.isArray(value)) {
    const nameOf = (entry: unknown): string => {
      const { name, accountName } = (entry ?? {}) as { name?: string; accountName?: string };
      return name ?? accountName ?? "";
    };
    return value.map(sortedByName).sort((a, b) => nameOf(a).localeCompare(nameOf(b), "de"));
  }
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, sortedByName(part)]));
}

/**
 * The server returns commitments and their categories in no fixed order, so two
 * runs can show the same data differently. Only the order is changed here.
 */
async function keepOrder(page: Page): Promise<void> {
  await page.route(
    /\/api\/trpc\/(dashboard\.month|transfers\.month|commitments\.list)/,
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: sortedByName(await response.json()) });
    },
  );
}

async function shot(page: Page, name: string): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await document.fonts.ready;
    // The time of loading differs in every run, and so does its width.
    for (const time of document.querySelectorAll("[data-testid='retrieved-at']")) {
      time.textContent = "Stand: 00.00.0000, 00:00:00";
    }
  });
  // Soft: one run names every page that differs.
  await expect.soft(page).toHaveScreenshot(`${name}.png`, { fullPage: true, scale: "device" });
}

test("every page", async ({ page, request }) => {
  for (const [name, path] of [
    ["01-sign-in", "/sign-in"],
    ["02-register", "/register"],
    ["03-confirm", "/confirm"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot(page, name);
  }

  const workspace = await createWorkspace(request, "screens");
  const { commitmentId } = await createHousehold(workspace);
  await signInWith(page, workspace);
  await keepOrder(page);

  // The last column is there only once the page shows its data.
  for (const [name, path, ready] of [
    ["04-dashboard", "/dashboard", "[data-testid='retrieved-at']"],
    ["05-plan", "/plan", "[data-testid='retrieved-at']"],
    ["06-commitments", "/commitments", ".cl-row"],
    ["07-commitment-new", "/commitments/new", "#commitment-category option"],
    ["08-commitment-edit", `/commitments/${commitmentId}`, ".list .row"],
    ["09-transfers", "/transfers", "[data-testid='transfers-list']"],
    ["10-settings-accounts", "/settings/accounts", "table"],
    ["11-settings-categories", "/settings/categories", "table"],
    ["12-settings-data", "/settings/data", "h1"],
  ] as const) {
    await page.goto(path);
    await page.locator(ready).first().waitFor({ state: "attached" });
    await shot(page, name);
  }
});
