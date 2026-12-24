import { expect, test } from "@playwright/test";
import {
  amountIn,
  firstOfMonth,
  history,
  listedAmount,
  newCommitmentAmount,
  openExistingCommitment,
  openNewCommitment,
  overrides,
  saveNewCommitment,
  setUpWorkspace,
  storedAmounts,
  submitAndReload,
} from "../support/amount-entry.js";
import { EXAMPLES, expectRefusals, TOO_MANY_DECIMALS } from "../support/amount-examples.js";

/**
 * Feature 005, User Story 1: the amount I type is the amount that is stored.
 *
 * Playwright's `fill` puts the whole text in at once, which is what pasting,
 * dictation and automatic filling do. Typing needs key presses.
 */

// FR-017: one test per row of the spec's background table that is wrong today.
// Every one of them failed before the fix, because of the stored figure.
test.describe("Feature 005: the defects of the background table", () => {
  test("new commitment: 3.000,00 is stored as 3.000,00 €, not 3,00 €", async ({ page }) => {
    await setUpWorkspace(page, "defect-new-a");
    await openNewCommitment(page, "Gehalt A");
    await newCommitmentAmount(page).fill("3.000,00");
    await saveNewCommitment(page);
    await page.waitForURL("**/commitments");

    await expect(listedAmount(page, "Gehalt A")).toHaveText("Ausgabe -3.000,00 €");
  });

  test("new commitment: 3.000 is stored as 3.000,00 €, not 3,00 €", async ({ page }) => {
    await setUpWorkspace(page, "defect-new-b");
    await openNewCommitment(page, "Gehalt B");
    await newCommitmentAmount(page).fill("3.000");
    await saveNewCommitment(page);
    await page.waitForURL("**/commitments");

    await expect(listedAmount(page, "Gehalt B")).toHaveText("Ausgabe -3.000,00 €");
  });

  test("amount from a date: 3.456,78 is stored as 3.456,78 €, not 3,46 €", async ({ page }) => {
    await setUpWorkspace(page, "defect-add-a");
    await openExistingCommitment(page);
    await page.getByLabel("Gültig ab").fill(firstOfMonth(0));
    await amountIn(history(page)).fill("3.456,78");
    await history(page).getByRole("button", { name: "Betrag hinzufügen" }).click();

    await expect(storedAmounts(history(page))).toHaveText([
      "Betrag -80,00 €",
      "Betrag -3.456,78 €",
    ]);
  });

  test("amount from a date: 12,345 is not rounded to 12,35 €", async ({ page }) => {
    await setUpWorkspace(page, "defect-add-b");
    await openExistingCommitment(page);
    await page.getByLabel("Gültig ab").fill(firstOfMonth(0));
    await amountIn(history(page)).fill("12,345");
    await submitAndReload(
      page,
      history(page).getByRole("button", { name: "Betrag hinzufügen" }),
      /amounts\.add/,
    );

    await expect(storedAmounts(history(page))).toHaveText(["Betrag -80,00 €"]);
  });

  test("single month: 1 000,00 is stored as 1.000,00 €, not 1,00 €", async ({ page }) => {
    await setUpWorkspace(page, "defect-month-a");
    await openExistingCommitment(page);
    await amountIn(overrides(page)).fill("1 000,00");
    await overrides(page).getByRole("button", { name: "Überschreiben" }).click();

    await expect(storedAmounts(overrides(page))).toHaveText(["Betrag -1.000,00 €"]);
  });

  test("single month: 12abc is not stored as 12,00 €", async ({ page }) => {
    await setUpWorkspace(page, "defect-month-b");
    await openExistingCommitment(page);
    await amountIn(overrides(page)).fill("12abc");
    await submitAndReload(
      page,
      overrides(page).getByRole("button", { name: "Überschreiben" }),
      /overrides\.set/,
    );

    // The history arrives in the same answer, so once it is there, an empty list
    // of single months is empty and not merely still loading.
    await expect(storedAmounts(history(page))).toHaveCount(1);
    await expect(storedAmounts(overrides(page))).toHaveText([]);
  });
});

test.describe("Feature 005: every example in every form (SC-001, SC-002)", () => {
  // Each test enters some twenty amounts through the real forms.
  test.describe.configure({ timeout: 120_000 });

  test("new commitment: readable amounts", async ({ page }) => {
    await setUpWorkspace(page, "new-ok");
    for (const [index, { text, field, stored, enter }] of EXAMPLES.entries()) {
      await test.step(`${enter.name} ${JSON.stringify(text)}`, async () => {
        const name = `Beispiel ${String(index + 1).padStart(2, "0")}`;
        await openNewCommitment(page, name);
        await enter(newCommitmentAmount(page), text);
        await expect(newCommitmentAmount(page)).toHaveValue(field);
        await saveNewCommitment(page);
        await page.waitForURL("**/commitments");
        await expect(listedAmount(page, name)).toHaveText(`Ausgabe -${stored}`);
      });
    }
  });

  test("new commitment: refused amounts keep every other entry", async ({ page }) => {
    await setUpWorkspace(page, "new-refused");
    await openNewCommitment(page, "Strom");
    await expectRefusals(
      page,
      newCommitmentAmount(page),
      page.getByRole("button", { name: "Verpflichtung anlegen" }),
      /commitments\.create/,
    );

    await expect(page.locator("form").getByLabel("Name", { exact: true })).toHaveValue("Strom");
    await expect(page.getByLabel("Startdatum")).toHaveValue(firstOfMonth(-1));
    await page.goto("/commitments");
    await expect(page.getByText("Strom")).toHaveCount(0);
  });

  test("amount from a date: readable amounts", async ({ page }) => {
    await setUpWorkspace(page, "add-ok");
    await openExistingCommitment(page);
    const expected = ["Betrag -80,00 €"];
    for (const [index, { text, field, stored, enter }] of EXAMPLES.entries()) {
      await test.step(`${enter.name} ${JSON.stringify(text)}`, async () => {
        await page.getByLabel("Gültig ab").fill(firstOfMonth(index));
        await enter(amountIn(history(page)), text);
        await expect(amountIn(history(page))).toHaveValue(field);
        await history(page).getByRole("button", { name: "Betrag hinzufügen" }).click();
        expected.push(`Betrag -${stored}`);
        await expect(storedAmounts(history(page))).toHaveText(expected);
        await expect(amountIn(history(page))).toHaveValue("");
      });
    }
  });

  test("amount from a date: refused amounts", async ({ page }) => {
    await setUpWorkspace(page, "add-refused");
    await openExistingCommitment(page);
    await page.getByLabel("Gültig ab").fill(firstOfMonth(0));
    await expectRefusals(
      page,
      amountIn(history(page)),
      history(page).getByRole("button", { name: "Betrag hinzufügen" }),
      /amounts\.add/,
    );

    await expect(page.getByLabel("Gültig ab")).toHaveValue(firstOfMonth(0));
    await page.reload();
    await expect(storedAmounts(history(page))).toHaveText(["Betrag -80,00 €"]);
  });

  test("single month: readable amounts, each replacing the one before (FR-016)", async ({
    page,
  }) => {
    await setUpWorkspace(page, "month-ok");
    await openExistingCommitment(page);
    for (const { text, field, stored, enter } of EXAMPLES) {
      await test.step(`${enter.name} ${JSON.stringify(text)}`, async () => {
        await enter(amountIn(overrides(page)), text);
        await expect(amountIn(overrides(page))).toHaveValue(field);
        await overrides(page).getByRole("button", { name: "Überschreiben" }).click();
        await expect(amountIn(overrides(page))).toHaveValue("");
        await expect(storedAmounts(overrides(page))).toHaveText([`Betrag -${stored}`]);
      });
    }
  });

  test("single month: refused amounts", async ({ page }) => {
    await setUpWorkspace(page, "month-refused");
    await openExistingCommitment(page);
    await expectRefusals(
      page,
      amountIn(overrides(page)),
      overrides(page).getByRole("button", { name: "Überschreiben" }),
      /overrides\.set/,
    );

    await page.reload();
    await expect(storedAmounts(history(page))).toHaveCount(1);
    await expect(storedAmounts(overrides(page))).toHaveText([]);
  });
});

test.describe("Feature 005: entering an amount", () => {
  test("an amount copied from a payslip arrives in the list, the dashboard and the plan", async ({
    page,
  }) => {
    await setUpWorkspace(page, "payslip");
    await openNewCommitment(page, "unused");

    // The real clipboard, not only a text set by the test.
    const name = page.locator("form").getByLabel("Name", { exact: true });
    await name.fill("3.000,00 €");
    await name.selectText();
    await page.keyboard.press("ControlOrMeta+C");
    await name.fill("Miete");
    await newCommitmentAmount(page).focus();
    await page.keyboard.press("ControlOrMeta+V");
    await expect(newCommitmentAmount(page)).toHaveValue("3000,00");

    await saveNewCommitment(page);
    await page.waitForURL("**/commitments");
    await expect(listedAmount(page, "Miete")).toHaveText("Ausgabe -3.000,00 €");

    await page.goto("/dashboard");
    await expect(
      page.locator(".ui-list-row").filter({ hasText: "Wohnen" }).locator(".amt"),
    ).toHaveText("Ausgabe -3.000,00 €");

    await page.goto("/plan");
    await expect(
      page.locator(".ui-list-row").filter({ hasText: "Miete" }).locator(".amt"),
    ).toHaveText("Ausgabe -3.000,00 €");
  });

  test("the cursor stays where the person is typing", async ({ page }) => {
    await setUpWorkspace(page, "cursor");
    await openNewCommitment(page, "Strom");
    const amount = newCommitmentAmount(page);
    const cursor = () => amount.evaluate((input: HTMLInputElement) => input.selectionStart);

    await amount.pressSequentially("1250");
    await amount.press("ArrowLeft");
    await amount.press("ArrowLeft");
    await amount.press(".");
    await expect(amount).toHaveValue("12,50");
    expect(await cursor()).toBe(3);

    // A second separator is not added, and the next digit still lands here.
    await amount.press("ArrowLeft");
    await amount.press("ArrowLeft");
    await amount.press(",");
    await expect(amount).toHaveValue("12,50");
    expect(await cursor()).toBe(1);
    await amount.press("9");
    await expect(amount).toHaveValue("192,50");
  });

  test("the message disappears as soon as the text changes", async ({ page }) => {
    await setUpWorkspace(page, "message");
    await openNewCommitment(page, "Strom");
    const amount = newCommitmentAmount(page);

    await amount.pressSequentially("3.000");
    await saveNewCommitment(page);
    await expect(amount).toHaveAccessibleDescription(TOO_MANY_DECIMALS);

    await amount.press("Backspace");
    await expect(page.getByRole("alert").filter({ hasText: TOO_MANY_DECIMALS })).toHaveCount(0);
    await expect(amount).not.toHaveAttribute("aria-invalid");
  });
});
