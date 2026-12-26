import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { submitRegistration, uniqueEmail } from "../support/account.js";
import { history } from "../support/amount-entry.js";
import { layoutProblems, setWidth } from "../support/layout.js";
import {
  LOOK_WIDTHS,
  withoutComputerExceptions,
  withoutEnlargedExceptions,
} from "../support/look.js";
import {
  createLayoutWorkspace,
  NAME_30,
  NAME_30_WORDS,
  signInWith,
  type LayoutWorkspace,
} from "../support/months.js";

/**
 * Feature 010, User Story 2, second half: accounts, categories, data management,
 * their dialogs, and the pages before signing in (FR-016 to FR-019).
 */

const COMPUTER = { width: 1280, height: 800 };

// Also when the project is a phone: the size is set here.
test.use({ viewport: COMPUTER });
test.describe.configure({ mode: "parallel" });

let household: LayoutWorkspace;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  household = await createLayoutWorkspace(request);
  await request.dispose();
});

test.beforeEach(async ({ page }) => {
  await signInWith(page, household);
});

async function open(page: Page, path: string, ready: string): Promise<void> {
  await page.goto(path);
  await page.locator(ready).first().waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
}

async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("a part of the page is missing");
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
}

const cards = (page: Page) => page.locator(".ui-card");
const styleOf = (target: Locator, property: string) =>
  target.evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);

/* -------------------------------------------------- Accounts and categories */

const LISTS = [
  {
    path: "/settings/accounts",
    add: "Konto hinzufügen",
    used: NAME_30_WORDS,
    detail: "Abschlag für das laufende Jahr.",
    fields: ["Name", "Notiz"],
    inUse: "Konto wird verwendet",
  },
  {
    path: "/settings/categories",
    add: "Kategorie hinzufügen",
    used: NAME_30,
    detail: "Ausgabe",
    fields: ["Name", "Richtung"],
    inUse: "Kategorie wird verwendet",
  },
] as const;

const entry = (page: Page, name: string): Locator =>
  page.getByRole("row").filter({ has: page.getByRole("cell", { name, exact: true }) });

for (const { path, add, used, detail, fields, inUse } of LISTS) {
  test(`Feature 010: ${path} has a card with the list and one for a new entry`, async ({
    page,
  }) => {
    await open(page, path, "table");
    await expect(cards(page)).toHaveCount(2);
    await expect(cards(page).first().getByRole("table")).toHaveCount(1);

    const group = page.getByRole("group", { name: add, exact: true });
    await expect(group.getByRole("heading", { level: 2, name: add })).toBeVisible();
    await expect(group.locator("label")).toHaveText([...fields]);
    await expect(group.getByRole("button", { name: add })).toBeVisible();

    // Two columns from 768 pixels on, as on the other pages with fields.
    for (const width of LOOK_WIDTHS) {
      await setWidth(page, width);
      const first = await boxOf(group.getByLabel(fields[0]));
      const second = await boxOf(group.getByLabel(fields[1]));
      expect(first.y === second.y, `at ${String(width)} pixels`).toBe(width >= 768);
      const list = await boxOf(cards(page).first());
      const form = await boxOf(cards(page).last());
      expect(form.y - list.bottom, `distance at ${String(width)} pixels`).toBeCloseTo(20, 0);
    }
  });

  test(`Feature 010: ${path} shows the detail below the name and the actions beside it`, async ({
    page,
  }) => {
    await open(page, path, "table");
    // Still a table for a screen reader, with its columns.
    await expect(page.getByRole("columnheader")).toHaveCount(3);
    const row = entry(page, used);
    const [name, second, rename, remove] = [
      row.getByRole("cell").first(),
      row.getByRole("cell").nth(1),
      row.getByRole("button", { name: "Umbenennen" }),
      row.getByRole("button", { name: "Löschen" }),
    ];
    await expect(second).toContainText(detail);
    for (const width of [768, 1280]) {
      await setWidth(page, width);
      const card = await boxOf(cards(page).first());
      expect((await boxOf(second)).y).toBeGreaterThanOrEqual((await boxOf(name)).bottom - 1);
      expect((await boxOf(rename)).x).toBeGreaterThanOrEqual((await boxOf(name)).right);
      expect((await boxOf(remove)).x).toBeGreaterThanOrEqual((await boxOf(rename)).right + 8);
      const end = card.right - (await boxOf(remove)).right;
      expect(end, "the actions stand at the end of the card").toBeLessThanOrEqual(25);
    }
  });

  test(`Feature 010: ${path}, deleting differs by its word and by its colour`, async ({ page }) => {
    await open(page, path, "table");
    const row = entry(page, used);
    const rename = row.getByRole("button", { name: "Umbenennen" });
    const remove = row.getByRole("button", { name: "Löschen" });
    expect(await styleOf(remove, "color")).not.toBe(await styleOf(rename, "color"));
  });

  test(`Feature 010: ${path}, dialogs look like cards and keep their distances`, async ({
    page,
  }) => {
    await open(page, path, "table");
    await entry(page, used).getByRole("button", { name: "Umbenennen" }).click();
    const rename = page.getByRole("dialog", { name: "Umbenennen" });
    await expect(rename.getByLabel("Name"), "typing can start at once").toBeFocused();
    await expectDialogLook(page, rename, ["Speichern"]);
    await page.keyboard.press("Escape");
    await expect(rename).toBeHidden();
    await expect(entry(page, used).getByRole("button", { name: "Umbenennen" })).toBeFocused();

    await entry(page, used).getByRole("button", { name: "Löschen" }).click();
    await expectDialogLook(page, page.getByRole("dialog", { name: inUse }), [
      "Umbenennen",
      "Abbrechen",
    ]);
  });
}

/** Also with the largest text: nothing touches, and closing stands beside the title. */
async function expectDialogLook(page: Page, dialog: Locator, actions: string[]): Promise<void> {
  await expect(dialog).toBeVisible();
  expect(await styleOf(dialog, "border-top-left-radius")).toBe(
    await styleOf(cards(page).first(), "border-top-left-radius"),
  );
  for (const width of LOOK_WIDTHS) {
    await setWidth(page, width);
    const where = `dialog at ${String(width)} pixels`;
    const frame = await boxOf(dialog);
    const title = await boxOf(dialog.getByRole("heading", { level: 2 }));
    const close = await boxOf(dialog.getByRole("button", { name: "Schließen" }));
    expect(close.y, `${where}: beside the title`).toBeLessThan(title.bottom);
    expect(close.x, where).toBeGreaterThanOrEqual(title.right - 1);
    expect(frame.right - close.right, `${where}: at the end`).toBeLessThanOrEqual(25);

    const buttons = await Promise.all(
      actions.map((name) => boxOf(dialog.getByRole("button", { name, exact: true }))),
    );
    const above = await boxOf(dialog.locator("p, .field").last());
    for (const [index, button] of buttons.entries()) {
      expect(button.y - above.bottom, `${where}: below the content`).toBeGreaterThanOrEqual(12);
      const before = buttons[index - 1];
      if (before === undefined) continue;
      const gap = Math.max(button.x - before.right, button.y - before.bottom);
      expect(gap, `${where}: between the buttons`).toBeGreaterThanOrEqual(8);
    }
    expect(withoutComputerExceptions(await layoutProblems(page), width), where).toEqual([]);
    await expectNoSeriousA11yViolations(page, where, "dialog[open]");
  }
  await setWidth(page, COMPUTER.width, COMPUTER.height);
}

test("Feature 010: the dialog for an amount looks the same", async ({ page }) => {
  await open(page, `/commitments/${household.commitmentId}`, ".ui-list-row");
  await history(page)
    .getByRole("button", { name: /bearbeiten$/ })
    .first()
    .click();
  await expectDialogLook(page, page.getByRole("dialog", { name: "Betrag bearbeiten" }), [
    "Speichern",
    "Abbrechen",
  ]);
});

test("Feature 010: a refused name is said inside the card", async ({ page }) => {
  await open(page, "/settings/accounts", "table");
  const group = page.getByRole("group", { name: "Konto hinzufügen" });
  await group.getByLabel("Name").fill(NAME_30_WORDS);
  await group.getByRole("button", { name: "Konto hinzufügen" }).click();
  await expect(group.getByRole("alert")).toHaveText("Dieser Name wird bereits verwendet.");
  await expect(group.getByLabel("Name")).toBeFocused();
});

/* ----------------------------------------------------------- Data management */

test("Feature 010: data management has two cards, and deleting looks different", async ({
  page,
}) => {
  await open(page, "/settings/data", "form");
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).getByRole("heading", { level: 2 })).toHaveText([
    "Daten exportieren",
    "Konto löschen",
  ]);
  await expect(cards(page).last()).toContainText("Diese Aktion ist unwiderruflich.");

  const load = page.getByRole("button", { name: "Daten herunterladen" });
  const remove = page.getByRole("button", { name: "Konto unwiderruflich löschen" });
  expect(await styleOf(remove, "color")).not.toBe(await styleOf(load, "color"));
  // Not the look of the main action either (FR-002).
  const accent = await page
    .locator(".app-name__logo")
    .first()
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(await styleOf(remove, "background-color")).not.toBe(accent);
});

/* ---------------------------------------------------- Pages before signing in */

const PUBLIC_PAGES = [
  { path: "/sign-in", title: "Anmelden", other: "Noch kein Konto? Registrieren." },
  { path: "/register", title: "Konto erstellen", other: "Bereits registriert? Anmelden." },
  { path: "/confirm", title: "E-Mail-Adresse bestätigen", other: "Zurück zur Anmeldung" },
  {
    path: "/confirm?token=unbekannt",
    title: "E-Mail-Adresse bestätigen",
    other: "Zurück zur Anmeldung",
  },
] as const;

/** FR-016: the name of the app, below it one card of limited width, then the other page. */
async function expectPublicLook(page: Page, title: string, other: string): Promise<void> {
  for (const width of LOOK_WIDTHS) {
    await setWidth(page, width, 800);
    const where = `at ${String(width)} pixels`;
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).getByRole("heading", { level: 1 })).toHaveText(title);
    const name = await boxOf(page.locator("main").getByText("Finanzplaner", { exact: true }));
    const card = await boxOf(cards(page));
    const link = await boxOf(page.getByRole("link", { name: other }));
    expect(card.y, `below the name ${where}`).toBeGreaterThanOrEqual(name.bottom);
    expect(link.y, `above the other page ${where}`).toBeGreaterThanOrEqual(card.bottom);
    expect(card.width, where).toBeLessThanOrEqual(26 * 16);
    expect(card.width, where).toBeGreaterThanOrEqual(Math.min(24 * 16, width - 32));
    expect(card.x + card.width / 2, `in the middle ${where}`).toBeCloseTo(width / 2, 0);
  }
}

for (const { path, title, other } of PUBLIC_PAGES) {
  test(`Feature 010: ${path} shows the name of the app and one card`, async ({ page }) => {
    await open(page, path, "h1");
    await expectPublicLook(page, title, other);
  });
}

test("Feature 010: what follows on these pages has the same look", async ({ page }) => {
  // Registered, but not confirmed yet.
  await submitRegistration(page, { email: uniqueEmail("look"), displayName: "Alex Muster" });
  await expectPublicLook(
    page,
    "Bestätigungslink wurde versendet",
    "Bereits registriert? Anmelden.",
  );
  for (const width of LOOK_WIDTHS) {
    await setWidth(page, width);
    const problems = withoutComputerExceptions(await layoutProblems(page), width);
    // The longest title takes a second line, and is complete.
    expect(problems.filter((problem) => !problem.startsWith("one line: h1 "))).toEqual([]);
    await expectNoSeriousA11yViolations(page, `registered, ${String(width)} pixels`);
  }

  await open(page, "/sign-in", "form");
  await page.getByLabel("E-Mail-Adresse").fill(uniqueEmail("nobody"));
  await page.getByLabel("Passwort").fill("falsches Passwort");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(cards(page).getByRole("alert")).toContainText("Anmeldung fehlgeschlagen.");
  await expect(page.getByLabel("Passwort")).toBeFocused();
  await expectPublicLook(page, "Anmelden", "Noch kein Konto? Registrieren.");
});

/* ------------------------------------------ Forced colours and text of 200 % */

const PAGES = [
  ["/settings/accounts", "table"],
  ["/settings/categories", "table"],
  ["/settings/data", "form"],
  ["/sign-in", "form"],
  ["/register", "form"],
  ["/confirm", "h1"],
] as const;

for (const [path, ready] of PAGES) {
  test(`Feature 010: ${path} in forced colours`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await open(page, path, ready);
    // Shadows disappear there, so the border has to show where a card ends.
    await expect(cards(page).first()).toHaveCSS("border-top-style", "solid");
    for (const width of LOOK_WIDTHS) {
      await setWidth(page, width);
      const where = `${path} at ${String(width)} pixels`;
      expect(withoutComputerExceptions(await layoutProblems(page), width), where).toEqual([]);
      await expectNoSeriousA11yViolations(page, where);
    }
  });

  test(`Feature 010: with text of 200 %, ${path} keeps everything`, async ({
    playwright,
    baseURL,
  }) => {
    const browser = await playwright.chromium.launch({
      args: ["--blink-settings=defaultFontSize=32"],
    });
    try {
      const context = await browser.newContext({ baseURL: baseURL ?? "", locale: "de-DE" });
      const page = await context.newPage();
      await signInWith(page, household);
      await open(page, path, ready);
      await expect(cards(page).first()).toBeVisible();
      // From 2048 pixels on, this text size has the layout of a computer.
      for (const width of [...LOOK_WIDTHS, 2100]) {
        await setWidth(page, width);
        const where = `${path} at ${String(width)} pixels, 200 %`;
        expect(withoutEnlargedExceptions(await layoutProblems(page)), where).toEqual([]);
        await expectNoSeriousA11yViolations(page, where);
      }
    } finally {
      await browser.close();
    }
  });
}
