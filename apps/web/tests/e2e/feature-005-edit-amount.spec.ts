import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations, expectTouchTargets } from "../support/a11y.js";
import {
  amountIn,
  firstOfMonth,
  history,
  openExistingCommitment,
  overrides,
  setUpWorkspace,
  storedAmounts,
} from "../support/amount-entry.js";
import { EXAMPLES, expectRefusals, TOO_MANY_DECIMALS } from "../support/amount-examples.js";

/**
 * Feature 005, User Story 2: I can edit a stored amount by hand.
 *
 * `openExistingCommitment` creates 80,00 € from the first of last month, so
 * the commitment always starts with an amount that applies from the past.
 */

/** "2026-11-01" → "1.11.2026", as the amount history shows it. */
function shownDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${String(day)}.${String(month)}.${String(year)}`;
}

function editButton(page: Page, date: string): Locator {
  return history(page).getByRole("button", { name: `Betrag ab ${shownDate(date)} bearbeiten` });
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Betrag bearbeiten" });
}

async function openDialog(page: Page, date: string): Promise<void> {
  await editButton(page, date).click();
  await expect(dialog(page)).toBeVisible();
}

async function save(page: Page): Promise<void> {
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
}

/** Adds 945,00 € from this month, next to the 80,00 € from last month. */
async function addSecondAmount(page: Page): Promise<void> {
  await page.getByLabel("Gültig ab").fill(firstOfMonth(0));
  await amountIn(history(page)).fill("945,00");
  await history(page).getByRole("button", { name: "Betrag hinzufügen" }).click();
  await expect(storedAmounts(history(page))).toHaveText(["Betrag -80,00 €", "Betrag -945,00 €"]);
}

/** What the dashboard shows for this month and, one step back, for last month. */
async function expectMonths(page: Page, current: string, previous: string): Promise<void> {
  const total = page.locator(".ui-list-row").filter({ hasText: "Wohnen" }).locator(".amt");
  await page.goto("/dashboard");
  await expect(total).toHaveText(`Ausgabe -${current}`);
  await page.getByRole("button", { name: "Vorheriger Monat" }).click();
  await expect(total).toHaveText(`Ausgabe -${previous}`);
}

test.describe("Feature 005: edit a stored amount", () => {
  test("scenarios 1 and 4: the only amount, from a past month, is edited in place", async ({
    page,
  }) => {
    await setUpWorkspace(page, "edit-only");
    await openExistingCommitment(page);

    await openDialog(page, firstOfMonth(-1));
    // FR-015: the owner sees from when the amount applies, and its figure.
    await expect(dialog(page)).toContainText(`Gültig ab ${shownDate(firstOfMonth(-1))}`);
    await expect(amountIn(dialog(page))).toHaveValue("80,00");
    await expect(amountIn(dialog(page))).toBeFocused();

    await amountIn(dialog(page)).fill("3.000,00 €");
    await expect(amountIn(dialog(page))).toHaveValue("3000,00");
    await save(page);

    await expect(dialog(page)).toBeHidden();
    await expect(storedAmounts(history(page))).toHaveText(["Betrag -3.000,00 €"]);
    await expect(editButton(page, firstOfMonth(-1))).toBeFocused();

    await page.reload();
    await expect(storedAmounts(history(page))).toHaveText(["Betrag -3.000,00 €"]);
    await expect(editButton(page, firstOfMonth(-1))).toBeVisible();
    await expectMonths(page, "3.000,00 €", "3.000,00 €");
  });

  test("scenario 2: editing the later amount leaves earlier months alone", async ({ page }) => {
    await setUpWorkspace(page, "edit-later");
    await openExistingCommitment(page);
    await addSecondAmount(page);

    await openDialog(page, firstOfMonth(0));
    await expect(amountIn(dialog(page))).toHaveValue("945,00");
    await amountIn(dialog(page)).fill("950,50");
    await amountIn(dialog(page)).press("Enter");

    await expect(storedAmounts(history(page))).toHaveText(["Betrag -80,00 €", "Betrag -950,50 €"]);
    await expectMonths(page, "950,50 €", "80,00 €");
  });

  test("scenario 3: editing the earlier amount leaves the later one alone", async ({ page }) => {
    await setUpWorkspace(page, "edit-earlier");
    await openExistingCommitment(page);
    await addSecondAmount(page);

    await openDialog(page, firstOfMonth(-1));
    await amountIn(dialog(page)).fill("90,00");
    await save(page);

    await expect(storedAmounts(history(page))).toHaveText(["Betrag -90,00 €", "Betrag -945,00 €"]);
    await expectMonths(page, "945,00 €", "90,00 €");
  });

  test("a month with its own amount keeps it", async ({ page }) => {
    await setUpWorkspace(page, "edit-override");
    await openExistingCommitment(page);
    await page.locator("#override-month").selectOption(firstOfMonth(0).slice(0, 7));
    await amountIn(overrides(page)).fill("5,00");
    await overrides(page).getByRole("button", { name: "Überschreiben" }).click();
    await expect(storedAmounts(overrides(page))).toHaveText(["Betrag -5,00 €"]);

    await openDialog(page, firstOfMonth(-1));
    await amountIn(dialog(page)).fill("90,00");
    await save(page);

    await expect(storedAmounts(history(page))).toHaveText(["Betrag -90,00 €"]);
    await expect(storedAmounts(overrides(page))).toHaveText(["Betrag -5,00 €"]);
    await expectMonths(page, "5,00 €", "90,00 €");
  });

  test("scenario 5: leaving the dialog changes nothing and returns the focus", async ({ page }) => {
    await setUpWorkspace(page, "edit-leave");
    await openExistingCommitment(page);
    const button = editButton(page, firstOfMonth(-1));

    const ways: [string, () => Promise<void>][] = [
      ["Escape", () => page.keyboard.press("Escape")],
      ["cancel", () => dialog(page).getByRole("button", { name: "Abbrechen" }).click()],
      ["close", () => dialog(page).getByRole("button", { name: "Schließen" }).click()],
    ];
    for (const [way, leave] of ways) {
      await test.step(way, async () => {
        await openDialog(page, firstOfMonth(-1));
        await amountIn(dialog(page)).fill("999,00");
        await leave();
        await expect(dialog(page)).toBeHidden();
        await expect(button).toBeFocused();
        await expect(storedAmounts(history(page))).toHaveText(["Betrag -80,00 €"]);

        // Opened again, the dialog starts from the stored amount.
        await openDialog(page, firstOfMonth(-1));
        await expect(amountIn(dialog(page))).toHaveValue("80,00");
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toBeHidden();
      });
    }

    await page.reload();
    await expect(storedAmounts(history(page))).toHaveText(["Betrag -80,00 €"]);
  });

  test("offline: the dialog says so and keeps the text", async ({ page, context }) => {
    await setUpWorkspace(page, "edit-offline");
    await openExistingCommitment(page);
    await openDialog(page, firstOfMonth(-1));
    await amountIn(dialog(page)).fill("90,00");

    await context.setOffline(true);
    await save(page);
    await expect(dialog(page).getByRole("alert")).toHaveText(
      "Diese Aktion erfordert eine Internetverbindung.",
    );
    await expect(amountIn(dialog(page))).toHaveValue("90,00");

    // Nothing was stored in the meantime. The app reloads an open page by
    // itself when the connection returns, which would interrupt a navigation
    // there, so a second page looks at the stored amount.
    await page.close();
    await context.setOffline(false);
    const later = await context.newPage();
    await later.goto("/commitments");
    await expect(later.locator(".ui-list-row .amt")).toHaveText("Ausgabe -80,00 €");
  });

  test("has no serious or critical accessibility violation", async ({ page }) => {
    await setUpWorkspace(page, "edit-axe");
    await openExistingCommitment(page);
    await openDialog(page, firstOfMonth(-1));
    await expectNoSeriousA11yViolations(page, "the edit dialog", "dialog[open]");

    await amountIn(dialog(page)).fill("");
    await amountIn(dialog(page)).pressSequentially("3.000");
    await save(page);
    await expect(amountIn(dialog(page))).toHaveAccessibleDescription(TOO_MANY_DECIMALS);
    await expectNoSeriousA11yViolations(page, "the edit dialog, refused", "dialog[open]");
  });
});

/**
 * The list cuts off what does not fit, and Playwright scrolls inside it by
 * itself before a click. So the position is compared, without any click.
 */
test("Feature 005: the buttons of the amount history are not cut off", async ({ page }) => {
  await setUpWorkspace(page, "edit-visible");
  await openExistingCommitment(page);

  const list = await history(page).locator(".ui-card").boundingBox();
  const buttons = history(page).locator(".ui-list-row").getByRole("button");
  await expect(buttons).toHaveCount(2);
  for (const button of await buttons.all()) {
    const box = await button.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(list!.x);
    expect(box!.x + box!.width).toBeLessThanOrEqual(list!.x + list!.width);
  }
});

test("Feature 005: every control of the edit dialog is at least 44 pixels in size", async ({
  page,
}) => {
  await setUpWorkspace(page, "edit-touch");
  await openExistingCommitment(page);
  await openDialog(page, firstOfMonth(-1));
  await expectTouchTargets(page, "dialog[open] button, dialog[open] input");
});

test.describe("Feature 005: every example in the edit dialog (SC-001, SC-002)", () => {
  test.describe.configure({ timeout: 120_000 });

  test("readable amounts", async ({ page }) => {
    await setUpWorkspace(page, "edit-ok");
    await openExistingCommitment(page);
    for (const { text, field, stored, enter } of EXAMPLES) {
      await test.step(`${enter.name} ${JSON.stringify(text)}`, async () => {
        await openDialog(page, firstOfMonth(-1));
        await enter(amountIn(dialog(page)), text);
        await expect(amountIn(dialog(page))).toHaveValue(field);
        await save(page);
        await expect(dialog(page)).toBeHidden();
        await expect(storedAmounts(history(page))).toHaveText([`Betrag -${stored}`]);
      });
    }
  });

  test("refused amounts", async ({ page }) => {
    await setUpWorkspace(page, "edit-refused");
    await openExistingCommitment(page);
    await openDialog(page, firstOfMonth(-1));
    await expectRefusals(
      page,
      amountIn(dialog(page)),
      dialog(page).getByRole("button", { name: "Speichern" }),
      /amounts\.update/,
    );

    await page.reload();
    await expect(storedAmounts(history(page))).toHaveText(["Betrag -80,00 €"]);
  });
});
