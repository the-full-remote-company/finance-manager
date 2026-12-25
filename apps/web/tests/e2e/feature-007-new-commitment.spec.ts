import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { firstOfMonth } from "../support/amount-entry.js";
import { createWorkspace, signInWith } from "../support/months.js";

/**
 * Feature 007, FR-032 and SC-010: a new commitment cannot be sent before its
 * accounts and categories are loaded. Sent earlier, its category was empty and
 * the server refused it.
 */

// The lists are held back below. A service worker must not answer instead.
test.use({ serviceWorkers: "block" });

const LISTS = /\/api\/trpc\/(accounts|categories)\.list/;

const fields = (page: Page) => ({
  name: page.locator("form").getByLabel("Name", { exact: true }),
  startDate: page.getByLabel("Startdatum"),
  amount: page.getByLabel("Betrag in Euro"),
});
const button = (page: Page) => page.locator("form button[type=submit]");
// Not `getByRole("alert")`: Next.js always has an empty one in the page.
const message = (page: Page) => page.locator('p[role="alert"]');

/**
 * Opens the form while accounts and categories do not arrive. The returned
 * function lets the requests go on, or fail.
 */
async function openWithoutLists(page: Page, label: string): Promise<(fail?: boolean) => void> {
  const workspace = await createWorkspace(page.request, label);
  await workspace.create("accounts.create", { name: "Girokonto" });
  await workspace.create("categories.create", { name: "Wohnen", direction: "expense" });
  await signInWith(page, workspace);

  let release: (fail?: boolean) => void = () => undefined;
  const held = new Promise<boolean>((resolve) => {
    release = (fail = false) => {
      resolve(fail);
    };
  });
  await page.route(LISTS, async (route) => {
    if (await held) await route.abort();
    else await route.continue();
  });
  await page.goto("/commitments/new");
  await expect(fields(page).name).toBeVisible();
  return release;
}

test("Feature 007: a new commitment waits for its accounts and categories", async ({ page }) => {
  const release = await openWithoutLists(page, "new-waits");
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("commitments.create")) sent.push(request.url());
  });
  const { name, startDate, amount } = fields(page);

  await expect(button(page)).toHaveText("Wird geladen …");
  await expect(button(page)).toBeDisabled();
  await name.fill("Miete");
  await startDate.fill(firstOfMonth(0));
  await amount.fill("950,00");
  await expectNoSeriousA11yViolations(page, "the form while it is loading");

  await name.press("Enter");
  await button(page).click({ force: true });
  await page.waitForTimeout(3000);
  expect(sent).toEqual([]);

  release();
  await expect(button(page)).toHaveText("Verpflichtung anlegen");
  await expect(button(page)).toBeEnabled();
  await expect(name).toHaveValue("Miete");
  await expect(startDate).toHaveValue(firstOfMonth(0));
  await expect(amount).toHaveValue("950,00");
  await expect(page.getByLabel("Kategorie").locator("option:checked")).toHaveText("Wohnen");
  await expect(page.getByLabel("Konto", { exact: true }).locator("option:checked")).toHaveText(
    "Girokonto",
  );

  const answer = page.waitForResponse(/commitments\.create/);
  await button(page).click();
  expect((await answer).status()).toBe(200);
  await page.waitForURL("**/commitments");
  // The text only: at a phone's width the list shows names from pull request 2 on.
  const section = page.locator(".ui-card").filter({
    has: page.locator(".ui-card__header", { hasText: "Wohnen" }),
  });
  await expect(section.locator(".ui-list-row")).toHaveCount(1);
  await expect(section.locator(".ui-list-row")).toContainText("Miete");
  await expect(section.locator(".ui-list-row")).toContainText("Girokonto");
  expect(sent).toHaveLength(1);
});

for (const { situation, offline, text } of [
  {
    situation: "loading fails",
    offline: false,
    text: "Etwas ist schiefgelaufen. Bitte erneut versuchen.",
  },
  {
    situation: "there is no connection",
    offline: true,
    text: "Diese Aktion erfordert eine Internetverbindung.",
  },
]) {
  test(`Feature 007: a new commitment says at once when ${situation}`, async ({
    page,
    context,
  }) => {
    const release = await openWithoutLists(page, "new-fails");
    await fields(page).name.fill("Miete");

    await context.setOffline(offline);
    release(true);

    await expect(message(page)).toHaveText(text);
    await expect(button(page)).toBeDisabled();
    await expect(fields(page).name).toHaveValue("Miete");
    await expectNoSeriousA11yViolations(page, `the form when ${situation}`);
  });
}
