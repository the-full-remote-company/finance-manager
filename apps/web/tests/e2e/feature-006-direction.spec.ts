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
): Promise<string> {
  return workspace.create("commitments.create", {
    name,
    direction,
    kind: "expense",
    categoryId: await workspace.create("categories.create", { name, direction }),
    sourceAccountId: await workspace.create("accounts.create", { name: `Konto ${name}` }),
    rhythm: "monthly",
    startDate: firstOfMonth(0),
    initialAmount: { minor, currency: "EUR" },
  });
}

const remainingCard = (page: Page): Locator => page.locator(".kpi-card").last();

for (const path of ["/dashboard", "/plan"]) {
  test.describe(`Feature 006: the remaining amount on ${path}`, () => {
    test("expenses without income are a shortfall, with its sign", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "shortfall");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await signInWith(page, workspace);
      await page.goto(path);

      await expect(remainingCard(page)).toHaveText(/^Fehlbetrag\s*-900,00\s€$/);
      await expectNoSeriousA11yViolations(page, `${path} shortfall`, ".kpi-card--negative");
    });

    test("one cent too little is a shortfall", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "cent");
      await createCommitment(workspace, "Gehalt", "income", "89999");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await signInWith(page, workspace);
      await page.goto(path);

      await expect(remainingCard(page)).toHaveText(/^Fehlbetrag\s*-0,01\s€$/);
    });

    test("a surplus is available, without a sign", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "surplus");
      await createCommitment(workspace, "Gehalt", "income", "300000");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await signInWith(page, workspace);
      await page.goto(path);

      await expect(remainingCard(page)).toHaveText(/^Verfügbar\s*2\.100,00\s€$/);
      // Income and expenses look as before, whatever remains.
      await expect(page.locator(".kpi-card").nth(0)).toHaveText(/^Einnahmen\s*3\.000,00\s€$/);
      await expect(page.locator(".kpi-card").nth(1)).toHaveText(/^Ausgaben\s*900,00\s€$/);
    });

    test("exactly nothing left is not a shortfall", async ({ page, request }) => {
      const workspace = await createWorkspace(request, "zero");
      await createCommitment(workspace, "Gehalt", "income", "90000");
      await createCommitment(workspace, "Miete", "expense", "90000");
      await signInWith(page, workspace);
      await page.goto(path);

      await expect(remainingCard(page)).toHaveText(/^Verfügbar\s*0,00\s€$/);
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
    await expectNoSeriousA11yViolations(page, "amounts of an income", ".list");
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
