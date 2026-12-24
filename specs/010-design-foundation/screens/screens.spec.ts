import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { firstOfMonth } from "../../../apps/web/tests/support/amount-entry.js";
import {
  createWorkspace,
  monthAt,
  signInWith,
  type Workspace,
} from "../../../apps/web/tests/support/months.js";

/**
 * Takes every page once, with made-up data only, and writes down every amount
 * it shows. How to run and compare: screens.config.ts.
 *
 * It finds buttons, texts and amounts as a person does and never by a class
 * name, so that it stays valid while the pages are rebuilt.
 */

/** This month has a surplus. Two months later, one expense makes it a shortfall. */
const SHORTFALL = 2;

interface Household {
  commitmentId: string;
  commitments: string[];
  /** Categories and accounts, which stand above several commitments. */
  groups: string[];
}

async function createHousehold(workspace: Workspace): Promise<Household> {
  const commitments: string[] = [];
  const groups: string[] = [];

  const account = (name: string, note?: string) => {
    groups.push(name);
    return workspace.create("accounts.create", note === undefined ? { name } : { name, note });
  };
  const giro = await account("Girokonto", "Gehaltseingang und laufende Kosten");
  const savings = await account("Tagesgeldkonto");
  const shared = await account("Gemeinschaftskonto Haushalt", "Miete, Strom, Lebensmittel");
  const depot = await account("Depot");

  const category = (name: string, direction = "expense") => {
    groups.push(name);
    return workspace.create("categories.create", { name, direction });
  };
  const salary = await category("Gehalt und Nebeneinkünfte", "income");
  const home = await category("Wohnen und Nebenkosten");
  const insurance = await category("Versicherungen");
  const mobility = await category("Mobilität");
  const leisure = await category("Freizeit und Abonnements");
  const saving = await category("Sparen und Vorsorge");

  const commitment = (name: string, categoryId: string, minor: string, more = {}) => {
    commitments.push(name);
    return workspace.create("commitments.create", {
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
  };
  const due = (rhythm: string, offset: number) => ({ rhythm, anchorMonth: monthAt(offset) });

  await commitment("Festgehalt", salary, "345000", { direction: "income" });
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
  const broadcast = await commitment("Rundfunkbeitrag", home, "5508", due("quarterly", 0));
  await commitment("Berufsunfähigkeitsversicherung", insurance, "7820", {
    noticeDeadline: firstOfMonth(1),
  });
  await commitment("Privathaftpflicht", insurance, "6480", due("yearly", 0));
  await commitment("Kfz-Versicherung", insurance, "48960", due("yearly", SHORTFALL));
  await commitment("Wartung Fahrrad", mobility, "9500", due("half_yearly", 1));
  await commitment("Deutschlandticket", mobility, "6300");
  await commitment("Neue Küche", home, "389000", {
    ...due("one_off", SHORTFALL),
    startDate: firstOfMonth(SHORTFALL),
  });
  await commitment("Fitnessstudio", leisure, "2990", { noticeDeadline: firstOfMonth(8) });
  await commitment("Tageszeitung digital", leisure, "1290");
  await commitment("Notgroschen", saving, "25000", { kind: "reserve", transferAccountId: savings });
  await commitment("Weltweiter Aktienfonds", saving, "30000", {
    kind: "reserve",
    transferAccountId: depot,
  });

  const amount = (minor: string) => ({ minor, currency: "EUR" });
  await workspace.create("amounts.add", {
    commitmentId: rent,
    effectiveFrom: firstOfMonth(0),
    amount: amount("121500"),
  });
  await workspace.create("overrides.set", {
    commitmentId: rent,
    month: monthAt(1),
    amount: amount("98000"),
  });
  // Its due month decides about the smoothed amounts of three months.
  await workspace.create("overrides.set", {
    commitmentId: broadcast,
    month: monthAt(0),
    amount: amount("7344"),
  });
  return { commitmentId: rent, commitments, groups };
}

/**
 * Every visible amount of the page, as "name: amount". The name is that of the
 * commitment, category or account it stands with. An amount for several of
 * them, such as a total, has none.
 */
async function amountsOf(page: Page, household: Household): Promise<string[]> {
  const amounts = await page.evaluate(({ commitments, groups }) => {
    const main = document.querySelector("main");
    if (main === null) return [];
    const nameFor = (start: Element): string => {
      for (let part: Element | null = start; part && part !== main; part = part.parentElement) {
        const text = part.textContent;
        const several = commitments.filter((name) => text.includes(name));
        if (several.length === 1) return several[0] ?? "";
        const above = groups.filter((name) => text.includes(name));
        if (several.length === 0 && above.length === 1) return above[0] ?? "";
        if (several.length > 1 || above.length > 1) return "-";
      }
      return "-";
    };
    const found: string[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent?.checkVisibility({ visibilityProperty: true })) continue;
      for (const [match] of (node.textContent ?? "").matchAll(/[-+−]?[\d.]+,\d{2}\s€/g)) {
        found.push(`${nameFor(parent)}: ${match.replace(/\s/g, " ")}`);
      }
    }
    return found;
  }, household);
  return amounts.sort();
}

/** Waits until every answer has arrived and nothing is loading any more. */
async function settled(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Wird geladen …")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
}

test("every page", async ({ page, request }, testInfo) => {
  const here = dirname(fileURLToPath(import.meta.url));
  const folder = join(here, "out", process.env.SCREENS_TAKE ?? "", testInfo.project.name);
  mkdirSync(folder, { recursive: true });
  // The window gets as high as the page, because the navigation of a computer
  // is as high as the window. An image of the whole page would show it cut off.
  const window = page.viewportSize() ?? { width: 0, height: 0 };
  const shot = async (name: string) => {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: window.width, height: Math.max(window.height, height) });
    await page.screenshot({ path: join(folder, `${name}.png`) });
    await page.setViewportSize(window);
  };

  for (const [name, path] of [
    ["01-sign-in", "/sign-in"],
    ["02-register", "/register"],
    ["03-confirm", "/confirm"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await settled(page);
    await shot(name);
  }

  const workspace = await createWorkspace(request, "screens");
  const household = await createHousehold(workspace);
  await signInWith(page, workspace);

  const lines: string[] = [];
  const record = async (title: string, expected: boolean) => {
    await settled(page);
    const amounts = await amountsOf(page, household);
    if (expected) expect(amounts.length, `amounts on ${title}`).toBeGreaterThan(0);
    lines.push(`# ${title}`, ...amounts, "");
  };

  for (const [name, path, ready] of [
    ["04-overview", "/dashboard", "Wohnen und Nebenkosten"],
    ["05-plan", "/plan", "Warmmiete"],
    ["09-transfers", "/transfers", "Gemeinschaftskonto Haushalt"],
  ] as const) {
    for (const view of path === "/transfers" ? ["-"] : ["Kassenwirksam", "Geglättet"]) {
      await page.goto(path);
      await expect(page.getByText(ready).first()).toBeVisible();
      if (view !== "-") await page.getByRole("button", { name: view }).click();
      await record(`${path}, ${view}, this month`, true);
      if (view !== "Geglättet") await shot(name);

      for (let step = 0; step < SHORTFALL; step += 1) {
        await page.getByRole("button", { name: "Nächster Monat" }).click();
        await settled(page);
      }
      if (path !== "/transfers") await expect(page.getByText("Fehlbetrag").first()).toBeVisible();
      await record(`${path}, ${view}, ${String(SHORTFALL)} months later`, true);
      if (view === "Kassenwirksam") await shot(`${name}-shortfall`);
    }
  }

  for (const [name, path, ready, hasAmounts] of [
    ["06-commitments", "/commitments", "Warmmiete", true],
    ["07-commitment-new", "/commitments/new", "Verpflichtung anlegen", false],
    ["08-commitment-edit", `/commitments/${household.commitmentId}`, "Betragshistorie", true],
    ["10-settings-accounts", "/settings/accounts", "Tagesgeldkonto", false],
    ["11-settings-categories", "/settings/categories", "Versicherungen", false],
    ["12-settings-data", "/settings/data", "Daten exportieren", false],
  ] as const) {
    await page.goto(path);
    await expect(page.getByText(ready).first()).toBeVisible();
    await record(name, hasAmounts);
    await shot(name);
  }

  writeFileSync(join(folder, "amounts.txt"), lines.join("\n"));
});
