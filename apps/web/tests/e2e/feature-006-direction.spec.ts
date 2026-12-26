import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { firstOfMonth, history, overrides, storedAmounts } from "../support/amount-entry.js";
import { createWorkspace, monthAt, signInWith, type Workspace } from "../support/months.js";

/**
 * Feature 006, User Story 2 (FR-006, FR-007): a shortfall and an income are
 * recognisable without colour. The cards on the dashboard and in the plan used
 * to drop the minus, and the amounts of an income used to carry one.
 */

type Direction = "income" | "expense";

async function createCommitment(
  workspace: Workspace,
  name: string,
  direction: Direction,
  minor: string,
  kind: "expense" | "reserve" = "expense",
): Promise<string> {
  return workspace.create("commitments.create", {
    name,
    direction,
    kind,
    categoryId: await workspace.create("categories.create", { name, direction }),
    sourceAccountId: await workspace.create("accounts.create", { name: `Konto ${name}` }),
    rhythm: "monthly",
    startDate: firstOfMonth(0),
    initialAmount: { minor, currency: "EUR" },
  });
}

/** The four amounts of the summary: income, expenses, reserves, and what remains. */
const amounts = (page: Page): Locator => page.locator(".ui-summary__amount");

/** What remains stands twice: as the largest figure and as the last of the four. */
async function expectRemaining(page: Page, label: string, amount: RegExp): Promise<void> {
  await expect(page.locator(".ui-summary__label")).toHaveText(label);
  await expect(page.locator(".ui-summary__figure")).toHaveText(amount);
  await expect(amounts(page)).toHaveCount(4);
  await expect(amounts(page).last().locator("dt")).toHaveText(label);
  await expect(amounts(page).last().locator("dd")).toHaveText(amount);
}

for (const path of ["/dashboard", "/plan"]) {
  test.describe(`Feature 006: the remaining amount on ${path}`, () => {
    test("expenses without income are a shortfall, with its sign", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "shortfall");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await signInWith(page, workspace);
      await page.goto(path);

      await expectRemaining(page, "Fehlbetrag", /^-900,00\s€$/);
      await expectNoSeriousA11yViolations(page, `${path} shortfall`, ".ui-summary--shortfall");
    });

    test("one cent too little is a shortfall", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "cent");
      await createCommitment(workspace, "Gehalt", "income", "89999");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await signInWith(page, workspace);
      await page.goto(path);

      await expectRemaining(page, "Fehlbetrag", /^-0,01\s€$/);
    });

    test("a surplus is available, without a sign", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "surplus");
      await createCommitment(workspace, "Gehalt", "income", "300000");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await createCommitment(workspace, "Notgroschen", "expense", "10000", "reserve");
      await signInWith(page, workspace);
      await page.goto(path);

      await expectRemaining(page, "Verfügbar", /^2\.000,00\s€$/);
      await expect(amounts(page).nth(0)).toHaveText(/^Einnahmen\s*3\.000,00\s€$/);
      // Together the 1.000,00 € that one amount used to be (feature 010, FR-010).
      await expect(amounts(page).nth(1)).toHaveText(/^Ausgaben\s*900,00\s€$/);
      await expect(amounts(page).nth(2)).toHaveText(/^Rücklagen\s*100,00\s€$/);
    });

    test("exactly nothing left is not a shortfall", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "zero");
      await createCommitment(workspace, "Gehalt", "income", "90000");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await signInWith(page, workspace);
      await page.goto(path);

      await expectRemaining(page, "Verfügbar", /^0,00\s€$/);
    });
  });
}

test.describe("Feature 006: the amounts of a commitment", () => {
  async function openWithOverride(
    page: Page,
    workspace: Workspace,
    direction: Direction,
  ): Promise<void> {
    const id = await createCommitment(workspace, "Beispiel", direction, "300000");
    await workspace.create("overrides.set", {
      commitmentId: id,
      month: monthAt(1),
      amount: { minor: "320000", currency: "EUR" },
    });
    await signInWith(page, workspace);
    await page.goto(`/commitments/${id}`);
    await expect(storedAmounts(history(page))).toHaveCount(1);
    await expect(storedAmounts(overrides(page))).toHaveCount(1);
  }

  const INCOME = [/^Einnahme\s\+3\.000,00\s€$/, /^Einnahme\s\+3\.200,00\s€$/] as const;
  const EXPENSE = [/^Betrag\s-3\.000,00\s€$/, /^Betrag\s-3\.200,00\s€$/] as const;

  test("an income is an income, also for a single month", async ({ page, request }) => {
    await openWithOverride(page, await createWorkspace(request, "income"), "income");

    await expect(storedAmounts(history(page))).toHaveText(INCOME[0]);
    await expect(storedAmounts(overrides(page))).toHaveText(INCOME[1]);
    await expectNoSeriousA11yViolations(page, "amounts of an income", ".commitment-edit__amounts");
  });

  test("an expense looks as before", async ({ page, request }) => {
    await openWithOverride(page, await createWorkspace(request, "expense"), "expense");

    await expect(storedAmounts(history(page))).toHaveText(EXPENSE[0]);
    await expect(storedAmounts(overrides(page))).toHaveText(EXPENSE[1]);
  });

  test("a direction that is not saved yet changes nothing", async ({ page, request }) => {
    await openWithOverride(page, await createWorkspace(request, "unsaved"), "income");

    await page.getByLabel("Richtung").selectOption({ label: "Ausgabe" });

    await expect(storedAmounts(history(page))).toHaveText(INCOME[0]);
    await expect(storedAmounts(overrides(page))).toHaveText(INCOME[1]);
  });
});
