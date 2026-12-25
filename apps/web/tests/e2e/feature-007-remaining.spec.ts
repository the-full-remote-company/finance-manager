import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { formatDate } from "../../lib/format-date.js";
import { formatMonthLong } from "../../lib/format-month.js";
import { firstOfMonth } from "../support/amount-entry.js";
import { layoutProblems, setWidth } from "../support/layout.js";
import {
  createLayoutWorkspace,
  createWorkspace,
  NAME_200,
  NAME_30,
  NAME_30_WORDS,
  signInWith,
  WORD_200,
  type LayoutWorkspace,
  type Workspace,
} from "../support/months.js";

/**
 * Feature 007, User Story 4: transfers, accounts, categories, editing and
 * dialogs can be read and used on a phone (FR-021 to FR-023), and the edge
 * cases of the specification that no other test covers.
 */

// Also when the project is a computer: the size is set here.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.describe.configure({ mode: "parallel" });

/** Long names, amounts of seven digits, a share. */
let household: LayoutWorkspace;
/** An opened commitment with short amounts, beside which both buttons have room. */
let rentId: string;

const SOURCE_LONG = "Gemeinschaftskonto der Eigentümer in der Nordstraße und im Westring";
/** Stays open, because some tests create an entry of their own. */
let api: APIRequestContext;

test.beforeAll(async ({ playwright, baseURL }) => {
  api = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  household = await createLayoutWorkspace(api);
  rentId = await createRent(household, "Miete");
  await createTransferFrom(household, SOURCE_LONG);
});

test.afterAll(async () => {
  await api.dispose();
});

test.beforeEach(async ({ page }) => {
  await signInWith(page, household);
});

/** A transfer whose source account does not fit on one line. */
async function createTransferFrom(workspace: Workspace, account: string): Promise<void> {
  await workspace.create("commitments.create", {
    name: "Umlage",
    direction: "expense",
    kind: "expense",
    categoryId: await workspace.create("categories.create", {
      name: "Umlagen",
      direction: "expense",
    }),
    sourceAccountId: await workspace.create("accounts.create", { name: account }),
    transferAccountId: await workspace.create("accounts.create", { name: "Rücklagenkonto" }),
    rhythm: "monthly",
    startDate: firstOfMonth(0),
    initialAmount: { minor: "3000", currency: "EUR" },
  });
}

/** A commitment with two short amounts and one for a single month. */
async function createRent(workspace: Workspace, name: string): Promise<string> {
  const sourceAccountId = await workspace.create("accounts.create", { name: `Konto ${name}` });
  const categoryId = await workspace.create("categories.create", {
    name: `Kategorie ${name}`,
    direction: "expense",
  });
  const commitmentId = await workspace.create("commitments.create", {
    name,
    direction: "expense",
    kind: "expense",
    categoryId,
    sourceAccountId,
    rhythm: "monthly",
    startDate: firstOfMonth(-2),
    initialAmount: { minor: "8000", currency: "EUR" },
  });
  await workspace.create("amounts.add", {
    commitmentId,
    effectiveFrom: firstOfMonth(1),
    amount: { minor: "9000", currency: "EUR" },
  });
  await workspace.create("overrides.set", {
    commitmentId,
    month: firstOfMonth(1).slice(0, 7),
    amount: { minor: "7000", currency: "EUR" },
  });
  return commitmentId;
}

async function open(page: Page, path: string, ready: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator(ready).first()).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
}

/**
 * Where the text of `target` is drawn, without what only screen readers read,
 * and whether all of it can be seen: not outside the screen, and not cut off by
 * anything it stands in.
 */
async function textOf(target: Locator) {
  return target.evaluate((element) => {
    const text = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || getComputedStyle(parent).clipPath === "inset(50%)") continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (box.width === 0) continue;
      text.left = Math.min(text.left, box.left);
      text.right = Math.max(text.right, box.right);
      text.top = Math.min(text.top, box.top);
      text.bottom = Math.max(text.bottom, box.bottom);
    }
    let left = 0;
    let right = document.documentElement.clientWidth;
    for (let part: Element | null = element; part; part = part.parentElement) {
      if (part === document.body || getComputedStyle(part).overflowX === "visible") continue;
      const box = part.getBoundingClientRect();
      left = Math.max(left, box.left);
      right = Math.min(right, box.right);
    }
    return {
      ...text,
      complete: text.right > text.left && text.left >= left - 1 && text.right <= right + 1,
    };
  });
}

/**
 * FR-023: every control that deletes or removes something, with the control
 * nearest to it if there are fewer than 8 pixels in between.
 */
async function tooNearToDelete(page: Page): Promise<{ checked: number; tooNear: string[] }> {
  return page.evaluate(() => {
    const controls = [
      ...document.querySelectorAll<HTMLElement>(
        ".app-content :is(a, button, input, select, textarea)",
      ),
    ].filter((control) => control.checkVisibility());
    const removing = controls.filter((control) =>
      /^(Löschen|Entfernen|Zurücksetzen|Konto.*löschen)$/.test(control.textContent.trim()),
    );
    const tooNear: string[] = [];
    for (const control of removing) {
      const box = control.getBoundingClientRect();
      for (const other of controls) {
        if (other === control) continue;
        const beside = other.getBoundingClientRect();
        const x = Math.max(beside.left - box.right, box.left - beside.right);
        const y = Math.max(beside.top - box.bottom, box.top - beside.bottom);
        const gap = Math.max(x, y);
        if (gap < 7.9) {
          tooNear.push(
            `"${control.textContent}" is ${String(Math.round(gap))} pixels from "${other.textContent || other.id}"`,
          );
        }
      }
    }
    return { checked: removing.length, tooNear };
  });
}

/** Texts that are drawn over each other, as pairs. */
async function overlaps(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const drawn: { node: Node; text: string; box: DOMRect }[] = [];
    const root = document.querySelector("dialog[open]") ?? document.querySelector(".app-content");
    if (!root) return ["no page"];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      const text = (node.textContent ?? "").trim();
      if (!parent || text === "" || parent.closest("option, textarea")) continue;
      let hidden = !parent.checkVisibility({ visibilityProperty: true });
      let right = Infinity;
      for (let part: Element | null = parent; part; part = part.parentElement) {
        const style = getComputedStyle(part);
        if (style.clipPath === "inset(50%)") hidden = true;
        if (style.position === "sticky") hidden = true; // lies over the page on purpose
        if (style.overflowX !== "visible") {
          right = Math.min(right, part.getBoundingClientRect().right);
        }
      }
      if (hidden) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const width = Math.min(rect.right, right) - rect.left;
        if (width > 0)
          drawn.push({ node, text, box: new DOMRect(rect.left, rect.top, width, rect.height) });
      }
    }
    const found: string[] = [];
    drawn.forEach(({ node, text, box }, index) => {
      for (const other of drawn.slice(index + 1)) {
        // The "…" of a shortened name is a box of its own over the same text.
        if (other.node === node) continue;
        const x = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
        const y = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
        // The lines of one text may touch, so a third of the height is needed.
        if (x > 1 && y > Math.min(box.height, other.box.height) / 3) {
          found.push(`"${text.slice(0, 40)}" and "${other.text.slice(0, 40)}"`);
        }
      }
    });
    return found;
  });
}

/* ------------------------------------------------------------------ Transfers */

const transfer = (page: Page, name: string): Locator =>
  page
    .getByTestId("transfers-list")
    .locator(".ui-list-row")
    .filter({ has: page.locator(".ui-list-row__name").getByText(name, { exact: true }) });

for (const width of [320, 390]) {
  test(`Feature 007: transfers at ${String(width)} pixels show name, account, share, amount and total`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, "/transfers", "[data-testid='transfers-list']");

    for (const { name, account, share, amount, beside } of [
      // 45 % of 9.999.999,99 €, rounded
      { name: NAME_30, account: NAME_30_WORDS, share: "45", amount: "4.500.000,00", beside: false },
      { name: NAME_30_WORDS, account: "Girokonto", amount: "45,50", beside: width === 390 },
      { name: "Notgroschen", account: "Girokonto", share: "50", amount: "125,00", beside: true },
    ]) {
      const row = transfer(page, name);
      const title = await textOf(row.locator(".ui-list-row__name"));
      const source = row.locator(".transfer-details__source");
      await expect(source).toHaveText(`Von: ${account}`);
      const from = await textOf(source);
      const figure = row.locator(".amt");
      await expect(figure).toContainText(amount);
      const sum = await textOf(figure);

      for (const [what, text] of Object.entries({ title, from, sum })) {
        expect(text.complete, `${name}: ${what} is complete`).toBe(true);
      }
      expect(from.bottom - from.top, `${name}: the account takes one line`).toBeLessThan(26);
      expect(from.top, `${name}: the account is below the name`).toBeGreaterThanOrEqual(
        title.bottom - 1,
      );
      if (beside) {
        expect(sum.top, `${name}: the amount is beside the name`).toBeLessThan(title.bottom);
      } else {
        expect(sum.top, `${name}: the amount is below the name`).toBeGreaterThanOrEqual(
          title.bottom - 1,
        );
      }
      const right = await row.evaluate((element) => element.getBoundingClientRect().right);
      expect(right - sum.right, `${name}: the amount is on the right`).toBeLessThan(24);

      if (share !== undefined) {
        const mark = row.locator(".pill");
        await expect(mark).toContainText(share);
        const text = await textOf(mark);
        expect(text.complete, `${name}: the share is complete`).toBe(true);
        expect(text.top, `${name}: the share is below the account`).toBeGreaterThanOrEqual(
          from.bottom - 1,
        );
      }
    }

    const totals = page.getByTestId("transfers-list").locator(".ui-card__total");
    expect(await totals.count()).toBe(4);
    for (const total of await totals.all()) {
      expect((await textOf(total)).complete, "every destination shows its total").toBe(true);
    }
  });
}

test("Feature 007: long names in the transfers open with a tap", async ({ page }) => {
  await open(page, "/transfers", "[data-testid='transfers-list']");
  const list = page.getByTestId("transfers-list");
  for (const name of [NAME_200, WORD_200.slice(0, 120), SOURCE_LONG]) {
    const button = list.getByRole("button", { name, exact: true }).first();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.tap();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const cut = await button.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(cut, "nothing of it is cut off").toBeLessThanOrEqual(1);
  }
});

/* -------------------------------------------------- Accounts and categories */

const SETTINGS = [
  {
    title: "accounts",
    path: "/settings/accounts",
    /** One that a commitment uses. */
    used: NAME_30_WORDS,
    usedTitle: "Konto wird verwendet",
    detail: "Zählerstand",
    create: (workspace: Workspace, name: string) =>
      workspace.create("accounts.create", { name, note: "Kurze Notiz" }),
  },
  {
    title: "categories",
    path: "/settings/categories",
    used: NAME_30,
    usedTitle: "Kategorie wird verwendet",
    detail: "Ausgabe",
    create: (workspace: Workspace, name: string) =>
      workspace.create("categories.create", { name, direction: "expense" }),
  },
] as const;

const entry = (page: Page, name: string): Locator =>
  page.getByRole("row").filter({ has: page.getByRole("cell", { name, exact: true }) });

for (const { title, path, used, usedTitle, detail, create } of SETTINGS) {
  test(`Feature 007: ${title} show both actions below the name`, async ({ page }) => {
    await open(page, path, "table");
    for (const width of [320, 390]) {
      await setWidth(page, width);
      const row = entry(page, used);
      const name = await textOf(row.getByRole("cell").first());
      const note = await textOf(row.getByRole("cell").nth(1));
      const rename = await textOf(row.getByRole("button", { name: "Umbenennen" }));
      const remove = await textOf(row.getByRole("button", { name: "Löschen" }));
      await expect(row.getByRole("cell").nth(1)).toContainText(detail);
      for (const [what, text] of Object.entries({ name, note, rename, remove })) {
        expect(text.complete, `${what} at ${String(width)} pixels`).toBe(true);
      }
      expect(note.top, "below the name").toBeGreaterThanOrEqual(name.bottom - 1);
      expect(rename.top, "below the note").toBeGreaterThanOrEqual(note.bottom - 1);
      expect(remove.top, "both on one line").toBeCloseTo(rename.top, 0);
    }
    // Still a table for a screen reader, with its columns (research R11).
    await expect(page.getByRole("table")).toHaveCount(1);
    await expect(page.getByRole("columnheader")).toHaveCount(3);
    await expect(page.getByRole("columnheader").first()).toHaveText("Name");
  });

  test(`Feature 007: ${title} can be renamed and deleted on a phone`, async ({ page }) => {
    const name = `Vorher ${title}`;
    const renamed = `Nachher ${title}`;
    await create(household, name);
    await open(page, path, "table");

    await entry(page, name).getByRole("button", { name: "Umbenennen" }).tap();
    const dialog = page.getByRole("dialog", { name: "Umbenennen" });
    await expect(dialog.getByLabel("Name")).toHaveValue(name);
    await dialog.getByLabel("Name").fill(renamed);
    await dialog.getByRole("button", { name: "Speichern" }).tap();
    await expect(dialog).toBeHidden();
    await expect(entry(page, renamed)).toBeVisible();
    await expect(entry(page, name)).toHaveCount(0);

    await entry(page, renamed).getByRole("button", { name: "Löschen" }).tap();
    await expect(entry(page, renamed)).toHaveCount(0);
    await expect(entry(page, used), "the others are still there").toBeVisible();
  });

  /** Every dialog of the page, one after the other. */
  test(`Feature 007: the dialogs of ${title} fit, also above a keyboard`, async ({ page }) => {
    await open(page, path, "table");
    await entry(page, used).getByRole("button", { name: "Umbenennen" }).tap();
    const rename = page.getByRole("dialog", { name: "Umbenennen" });
    await expect(rename.getByLabel("Name")).toHaveValue(used);
    await expectDialogFits(page, rename);
    await rename.getByRole("button", { name: "Schließen" }).tap();
    await expect(rename).toBeHidden();

    await entry(page, used).getByRole("button", { name: "Löschen" }).tap();
    const inUse = page.getByRole("dialog", { name: usedTitle });
    await expectDialogFits(page, inUse);
    await inUse.getByRole("button", { name: "Abbrechen" }).tap();
    await expect(inUse).toBeHidden();
  });
}

/* ------------------------------------------------------------------- Dialogs */

/**
 * FR-021, FR-022: at every size, the dialog is on the screen, and each of its
 * parts can be brought into view and is complete. 400 pixels are about what an
 * on-screen keyboard leaves.
 */
async function expectDialogFits(page: Page, dialog: Locator): Promise<void> {
  for (const [width, height] of [
    [390, 844],
    [390, 400],
    [320, 400],
    [768, 1024],
  ] as const) {
    const size = `${String(width)} x ${String(height)}`;
    await setWidth(page, width, height);
    const box = await dialog.boundingBox();
    if (box === null) throw new Error("the dialog is not there");
    expect(box.x, size).toBeGreaterThanOrEqual(0);
    expect(box.y, size).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, size).toBeLessThanOrEqual(width);
    expect(box.y + box.height, size).toBeLessThanOrEqual(height);

    for (const part of await dialog.locator("h2, label, p, input, button").all()) {
      await part.scrollIntoViewIfNeeded();
      await expect(part, size).toBeInViewport({ ratio: 1 });
    }
    const problems = await layoutProblems(page);
    expect(problems, `the dialog at ${size}`).toEqual([]);
  }
  await setWidth(page, 390);
  await expectNoSeriousA11yViolations(page, "a dialog on a phone", "dialog[open]");
}

test("Feature 007: the dialog for an amount fits, also with its longest message", async ({
  page,
}) => {
  await open(page, `/commitments/${rentId}`, ".ui-list-row");
  await page
    .getByRole("button", { name: /^Betrag ab .* bearbeiten$/ })
    .first()
    .tap();
  const dialog = page.getByRole("dialog", { name: "Betrag bearbeiten" });
  await expectDialogFits(page, dialog);

  await dialog.getByLabel("Betrag", { exact: true }).fill("-5");
  await dialog.getByRole("button", { name: "Speichern" }).tap();
  await expect(dialog.getByRole("alert")).toContainText("ohne Minuszeichen");
  await expectDialogFits(page, dialog);
});

test("Feature 007: on a phone, a dialog uses the full width", async ({ page }) => {
  await open(page, "/settings/accounts", "table");
  await entry(page, NAME_30_WORDS).getByRole("button", { name: "Umbenennen" }).tap();
  const field = page.getByRole("dialog").getByLabel("Name");
  for (const width of [320, 390]) {
    await setWidth(page, width);
    const box = await field.boundingBox();
    expect(box?.width, `the field at ${String(width)} pixels`).toBeGreaterThanOrEqual(width - 40);
  }
});

test("Feature 007: turning a tablet keeps an open dialog and what was typed", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await open(page, "/settings/accounts", "table");
  await entry(page, NAME_30_WORDS).getByRole("button", { name: "Umbenennen" }).tap();
  const dialog = page.getByRole("dialog", { name: "Umbenennen" });
  await dialog.getByLabel("Name").fill("Noch nicht gespeichert");

  for (const [width, height] of [
    [1024, 768],
    [768, 1024],
    [844, 390],
    [390, 844],
  ] as const) {
    await setWidth(page, width, height);
    await expect(dialog.getByLabel("Name")).toHaveValue("Noch nicht gespeichert");
    await expect(dialog.getByRole("button", { name: "Speichern" })).toBeInViewport({ ratio: 1 });
  }
  await dialog.getByRole("button", { name: "Schließen" }).tap();
  await expect(dialog).toBeHidden();
  await expect(
    entry(page, NAME_30_WORDS).getByRole("button", { name: "Umbenennen" }),
    "the page is not covered",
  ).toBeEnabled();
  await entry(page, NAME_30_WORDS).getByRole("button", { name: "Umbenennen" }).tap();
  await expect(dialog).toBeVisible();
});

/* -------------------------------------------------------- Opened commitment */

for (const kind of ["short", "large"] as const) {
  test(`Feature 007: dates and ${kind} amounts of an opened commitment can be read`, async ({
    page,
  }) => {
    const id = kind === "short" ? rentId : household.commitmentId;
    await open(page, `/commitments/${id}`, ".ui-list-row");
    const history = page.getByRole("region", { name: "Betragshistorie" }).locator(".ui-list-row");
    const months = page
      .getByRole("region", { name: "Monatsüberschreibungen" })
      .locator(".ui-list-row");
    await expect(history).toHaveCount(2);
    await expect(months).toHaveCount(1);

    for (const width of [320, 360, 390]) {
      await setWidth(page, width);
      for (const [row, when] of [
        [history.first(), formatDate(firstOfMonth(-2))],
        [history.last(), formatDate(firstOfMonth(1))],
        [months.first(), formatMonthLong(firstOfMonth(1).slice(0, 7))],
      ] as const) {
        const where = `${when} at ${String(width)} pixels`;
        await expect(row.locator(".ui-list-row__name")).toHaveText(when);
        const date = await textOf(row.locator(".ui-list-row__name"));
        const amount = await textOf(row.locator(".amt"));
        expect(date.complete, `the date ${where}`).toBe(true);
        expect(amount.complete, `the amount of ${where}`).toBe(true);
        expect(amount.top, `date and amount on one line, ${where}`).toBeLessThan(date.bottom);
        for (const button of await row.getByRole("button").all()) {
          const action = await textOf(button);
          expect(action.complete, `the action of ${where}`).toBe(true);
          expect(action.top, `below date and amount, ${where}`).toBeGreaterThanOrEqual(
            date.bottom - 1,
          );
        }
      }
    }
  });
}

test("Feature 007: an amount can be removed on a phone", async ({ page }) => {
  const commitmentId = await createRent(household, "zum Entfernen");
  await open(page, `/commitments/${commitmentId}`, ".ui-list-row");
  const history = page.getByRole("region", { name: "Betragshistorie" }).locator(".ui-list-row");
  await expect(history).toHaveCount(2);
  await history.last().getByRole("button", { name: "Entfernen" }).tap();
  await expect(history).toHaveCount(1);
  await expect(history).toContainText(formatDate(firstOfMonth(-2)));
});

/* ---------------------------------------------------- Deleting and removing */

for (const [title, path, ready] of [
  ["accounts", "/settings/accounts", "table"],
  ["categories", "/settings/categories", "table"],
  ["the stored data", "/settings/data", "h1"],
  ["an opened commitment", () => `/commitments/${rentId}`, ".ui-list-row"],
] as const) {
  test(`Feature 007: deleting ${title} keeps its distance from everything else`, async ({
    page,
  }) => {
    await open(page, typeof path === "string" ? path : path(), ready);
    for (const width of [320, 390, 768]) {
      await setWidth(page, width);
      const { checked, tooNear } = await tooNearToDelete(page);
      expect(checked, "something can be deleted here").toBeGreaterThan(0);
      expect(tooNear, `at ${String(width)} pixels`).toEqual([]);
    }
  });
}

/* ------------------------------------------------------------- On a computer */

test("Feature 007: on a computer, names in transfers and settings are plain text", async ({
  page,
}) => {
  await setWidth(page, 1280);
  for (const [path, ready] of [
    ["/transfers", "[data-testid='transfers-list']"],
    ["/settings/accounts", "table"],
    ["/settings/categories", "table"],
  ] as const) {
    await open(page, path, ready);
    await expect(page.locator(".app-content [aria-expanded]"), path).toHaveCount(0);
  }
  // The hint of the mouse, as before.
  await expect(page.locator(`td [title="${WORD_200.slice(0, 120)}"]`)).toBeVisible();
});

/* --------------------------------------------------------------- Edge cases */

const ALL_PAGES = [
  ["/dashboard", "[data-testid='retrieved-at']"],
  ["/plan", "[data-testid='retrieved-at']"],
  ["/commitments", ".ui-list-row"],
  ["/commitments/new", "#commitment-category option"],
  ["/commitments/[id]", ".ui-list-row"],
  ["/transfers", "[data-testid='transfers-list']"],
  ["/settings/accounts", "table"],
  ["/settings/categories", "table"],
  ["/settings/data", "h1"],
] as const;

/**
 * The edge case of the specification: nothing overlaps or disappears, and names
 * may end with "…" earlier, here also that of the page in the top bar. The fixed
 * titles and the month are shown completely, on two lines if needed. A field and
 * a list show as much as the width allows (FR-021).
 */
const ALLOWED_WHEN_ENLARGED = [
  /^complete name:/,
  /^width: p\.app-topbar__title /,
  /^one line: span\.ui-month-nav__label /,
  /^one line: h2(#overrides-heading)? "/,
  /^width: the content of input/,
  /^width: ".*" does not fit into the list /,
];

for (const [path, ready] of ALL_PAGES) {
  test(`Feature 007: with text of 200 %, nothing disappears on ${path}`, async ({
    playwright,
    baseURL,
  }) => {
    // The text size set in the browser. It also moves the limits in rem, which
    // a style rule in the page would not.
    const browser = await playwright.chromium.launch({
      args: ["--blink-settings=defaultFontSize=32"],
    });
    try {
      const context = await browser.newContext({ baseURL: baseURL ?? "", locale: "de-DE" });
      const page = await context.newPage();
      await signInWith(page, household);
      await open(page, path.replace("[id]", household.commitmentId), ready);
      expect(
        await page.evaluate(() => getComputedStyle(document.documentElement).fontSize),
        "the text is enlarged",
      ).toBe("32px");
      for (const width of [390, 768, 1280]) {
        await setWidth(page, width);
        const problems = (await layoutProblems(page)).filter(
          (problem) => !ALLOWED_WHEN_ENLARGED.some((allowed) => allowed.test(problem)),
        );
        expect(problems, `at ${String(width)} pixels`).toEqual([]);
        expect(await overlaps(page), `at ${String(width)} pixels`).toEqual([]);
      }
    } finally {
      await browser.close();
    }
  });
}

const PAGES_WITHOUT_DATA = [
  ["/dashboard", "Keine Ausgaben in diesem Monat."],
  ["/plan", null],
  ["/commitments", null],
  ["/transfers", null],
  ["/settings/accounts", "Noch keine Konten vorhanden."],
  ["/settings/categories", "Noch keine Kategorien vorhanden."],
] as const;

test("Feature 007: pages without data fit at 320 pixels", async ({ page, request }) => {
  await signInWith(page, await createWorkspace(request, "empty"));
  await page.setViewportSize({ width: 320, height: 844 });
  for (const [path, message] of PAGES_WITHOUT_DATA) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeAttached();
    if (message !== null) await expect(page.getByText(message)).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await layoutProblems(page), path).toEqual([]);
    expect(await overlaps(page), path).toEqual([]);
  }
});

for (const path of ["/dashboard", "/plan", "/transfers"]) {
  test(`Feature 007: a month that is not available offline fits at 320 pixels, ${path}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(path);
    await expect(page.locator(".app-content .amt").first()).toBeVisible();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    try {
      const message = page.getByText("Für diesen Monat liegen keine Offline-Daten vor.");
      // The next month may have been loaded in advance.
      for (let step = 0; step < 3 && !(await message.isVisible()); step += 1) {
        await page.getByRole("button", { name: "Nächster Monat" }).tap();
        await expect(message.or(page.locator(".app-content .amt").first())).toBeVisible();
      }
      await expect(message).toBeVisible();
      expect(await layoutProblems(page)).toEqual([]);
      expect(await overlaps(page)).toEqual([]);
    } finally {
      await context.setOffline(false);
    }
  });
}
