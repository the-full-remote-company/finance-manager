import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { firstOfMonth, history, overrides } from "../support/amount-entry.js";
import { layoutProblems, setWidth } from "../support/layout.js";
import { createLayoutWorkspace, signInWith, type LayoutWorkspace } from "../support/months.js";

/**
 * Feature 010, User Story 2, first half: commitments and transfers belong to
 * the same app as overview and plan (FR-005, FR-014, FR-015, FR-017 to FR-019).
 */

const COMPUTER = { width: 1280, height: 800 };
const WIDTHS = [320, 390, 768, 1280];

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

const PAGES = {
  list: { path: () => "/commitments", ready: ".app-content .amt" },
  new: { path: () => "/commitments/new", ready: "#commitment-category option" },
  opened: { path: () => `/commitments/${household.commitmentId}`, ready: ".app-content .amt" },
  transfers: { path: () => "/transfers", ready: ".app-content .amt" },
} as const;
type PageName = keyof typeof PAGES;

async function open(page: Page, name: PageName): Promise<void> {
  await page.goto(PAGES[name].path());
  await expect(page.locator(PAGES[name].ready).first()).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
}

const monthInWords = (offset: number) =>
  new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(firstOfMonth(offset)),
  );

/* ------------------------------------------------------------ Commitment list */

test("Feature 010: the commitment list has cards and no letter for a category", async ({
  page,
}) => {
  await open(page, "list");
  const cards = page.locator(".ui-card");
  // Income, and four categories with expenses.
  await expect(cards).toHaveCount(5);
  await expect(cards.first().getByRole("heading", { level: 2 })).toHaveText("Einnahmen");
  await expect(cards.first().locator(".ui-card__total .amt")).toContainText("+1.234.567,89");
  await expect(page.locator(".app-content .ui-list-row")).toHaveCount(7);

  const letters = await page.locator(".app-content").evaluate((root) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? "").trim();
      if (/^\p{L}$/u.test(text)) found.push(text);
    }
    return found;
  });
  expect(letters).toEqual([]);
});

/* ------------------------------------------------------------------ The fields */

/** Research R11. "Betrag in Euro" only exists while a commitment is created. */
const GROUPS = {
  Grunddaten: ["Name", "Kategorie", "Richtung", "Art"],
  Zahlung: ["Konto", "Zielkonto (optional)", "Rhythmus", "Startdatum"],
  Vertrag: ["Vertragsende (optional)", "Kündigungsfrist (optional)", "Beschreibung (optional)"],
};

const group = (page: Page, name: string): Locator => page.getByRole("group", { name, exact: true });

for (const name of ["new", "opened"] as const) {
  const groups = Object.entries(GROUPS).map(
    ([title, labels]) =>
      [title, title === "Zahlung" && name === "new" ? [...labels, "Betrag in Euro"] : labels] as [
        string,
        string[],
      ],
  );

  test(`Feature 010: the fields stand in three groups, ${name} commitment`, async ({ page }) => {
    await open(page, name);
    await expect(page.getByRole("group")).toHaveCount(3);
    for (const [title, labels] of groups) {
      await expect(group(page, title).getByRole("heading", { level: 2 })).toHaveText(title);
      await expect(group(page, title).locator("label")).toHaveText(labels);
    }

    // The month from which it is due stands behind the rhythm it belongs to.
    await page.getByLabel("Rhythmus").selectOption({ label: "Jährlich" });
    await expect(group(page, "Zahlung").locator("label").nth(3)).toHaveText("Ankermonat");
    await expect(group(page, "Zahlung").locator("label").nth(4)).toHaveText("Startdatum");
  });

  test(`Feature 010: eye and keyboard follow the same order, ${name} commitment`, async ({
    page,
  }) => {
    await open(page, name);
    const labels = groups.flatMap(([, entries]) => entries);
    for (const width of WIDTHS) {
      await setWidth(page, width);
      const where = `at ${String(width)} pixels`;

      // From top to bottom, and on one line from left to right.
      const drawn = await page
        .locator("form")
        .first()
        .locator("label")
        .evaluateAll((nodes) =>
          nodes
            .map((node) => ({ text: node.textContent, box: node.getBoundingClientRect() }))
            .sort((a, b) =>
              Math.abs(a.box.top - b.box.top) > 4 ? a.box.top - b.box.top : a.box.left - b.box.left,
            )
            .map(({ text }) => text),
        );
      expect(drawn, where).toEqual(labels);

      // Two columns from 768 pixels on, one below.
      const first = await group(page, "Grunddaten").getByLabel("Name").boundingBox();
      const second = await group(page, "Grunddaten").getByLabel("Kategorie").boundingBox();
      expect(first?.y === second?.y, `two columns ${where}`).toBe(width >= 768);

      await page.locator("form").first().getByLabel("Name", { exact: true }).focus();
      const reached: string[] = [];
      for (let step = 0; step < 40 && reached.length < labels.length; step += 1) {
        const label = await page.evaluate(() => {
          const field = document.activeElement as HTMLInputElement | null;
          return field?.labels?.[0]?.textContent ?? null;
        });
        // A date takes several key presses, one for each of its parts.
        if (label !== null && reached.at(-1) !== label) reached.push(label);
        await page.keyboard.press("Tab");
      }
      expect(reached, where).toEqual(labels);
    }
  });
}

test("Feature 010: amounts stand beside the form on a computer, below it elsewhere", async ({
  page,
}) => {
  await open(page, "opened");
  for (const width of [1280, 1024, 768, 390]) {
    await setWidth(page, width);
    const where = `at ${String(width)} pixels`;
    const form = await page.locator("form").first().boundingBox();
    const amounts = await history(page).boundingBox();
    const months = await overrides(page).boundingBox();
    if (!form || !amounts || !months) throw new Error("a part of the page is missing");
    expect(months.y, where).toBeGreaterThanOrEqual(amounts.y + amounts.height);
    if (width >= 1024) {
      expect(amounts.x, `beside the form ${where}`).toBeGreaterThanOrEqual(form.x + form.width);
      expect(Math.abs(amounts.y - form.y), `at the same height ${where}`).toBeLessThanOrEqual(1);
    } else {
      expect(amounts.y, `below the form ${where}`).toBeGreaterThanOrEqual(form.y + form.height);
    }
  }
});

test("Feature 010: months of single amounts are written in words", async ({ page }) => {
  await open(page, "opened");
  await expect(overrides(page).locator(".ui-list-row__name")).toHaveText(monthInWords(1));
  await expect(overrides(page).getByLabel("Monat").locator("option").nth(1)).toHaveText(
    /^\p{L}+ \d{4}$/u,
  );
});

test("Feature 010: what removes something differs by its word and by its colour", async ({
  page,
}) => {
  await open(page, "opened");
  const textColorOf = (button: Locator) => button.evaluate((node) => getComputedStyle(node).color);
  const edit = history(page).getByRole("button", { name: /bearbeiten$/ });
  const remove = history(page).getByRole("button", { name: "Entfernen", exact: true });
  const reset = overrides(page).getByRole("button", { name: "Zurücksetzen", exact: true });
  await expect(edit.first()).toHaveText("Bearbeiten");
  expect(await textColorOf(remove.first())).not.toBe(await textColorOf(edit.first()));
  expect(await textColorOf(reset)).toBe(await textColorOf(remove.first()));
});

/* ------------------------------------------------------------------- Transfers */

test("Feature 010: transfers write and change the month like the other pages", async ({ page }) => {
  await open(page, "transfers");
  const arrows = [];
  for (const name of ["transfers", "dashboard"]) {
    await page.goto(`/${name}`);
    const navigation = page.getByTestId("month-nav");
    await expect(page.getByTestId("month-label")).toHaveText(monthInWords(0));
    const next = navigation.getByRole("button", { name: "Nächster Monat" });
    await next.click();
    await expect(page.getByTestId("month-label")).toHaveText(monthInWords(1));
    await expect(next, "the focus stays on the arrow").toBeFocused();
    await navigation.getByRole("button", { name: "Vorheriger Monat" }).press("Enter");
    await expect(page.getByTestId("month-label")).toHaveText(monthInWords(0));
    arrows.push(
      await next.evaluate((node) => {
        const { width, height, borderRadius, borderColor } = getComputedStyle(node);
        return [width, height, borderRadius, borderColor, node.innerHTML];
      }),
    );
  }
  expect(arrows[0]).toEqual(arrows[1]);

  // The title of the page is there on a computer, on the line of the month.
  await open(page, "transfers");
  const title = await page.getByRole("heading", { level: 1, name: "Überweisungen" }).boundingBox();
  const month = await page.getByTestId("month-nav").boundingBox();
  if (!title || !month) throw new Error("title or month is missing");
  expect(month.x).toBeGreaterThan(title.x + title.width);
  expect(month.y).toBeLessThan(title.y + title.height);
});

test("Feature 010: one card per destination, with its total beside the name", async ({ page }) => {
  await open(page, "transfers");
  const cards = page.getByTestId("transfers-list").locator(".ui-card");
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    await expect(card.getByRole("heading", { level: 2 })).toHaveCount(1);
    await expect(card.locator(".ui-card__total .amt")).toContainText("Gesamtbetrag Zielkonto");
    expect(await card.locator(".ui-list-row").count()).toBeGreaterThan(0);
  }
});

/* --------------------------------------------------- Quickstart, step 3 */

/** No text below 13 pixels, apart from the marks of the design system (FR-004). */
async function tooSmall(page: Page): Promise<string[]> {
  return page.locator(".app-content").evaluate((root) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || (node.textContent ?? "").trim() === "" || parent.closest(".pill")) continue;
      const size = parseFloat(getComputedStyle(parent).fontSize);
      if (size < 12.99) found.push(`${(node.textContent ?? "").slice(0, 40)}: ${String(size)}`);
    }
    return found;
  });
}

/** Borders of fields and of buttons that have one, below 3:1 to what is around them. */
async function weakBorders(page: Page): Promise<string[]> {
  return page.locator(".app-content").evaluate((root) => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!canvas) return ["no canvas"];
    // Draws the colour, so that every way to write one can be read.
    const luminance = (color: string) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const clear = (color: string) => /^(transparent|.*[,/] ?0\))$/.test(color);
    const weak: string[] = [];
    for (const control of root.querySelectorAll("input, select, textarea, button, a.btn")) {
      const style = getComputedStyle(control);
      if (!control.checkVisibility() || style.borderTopWidth === "0px") continue;
      if (clear(style.borderTopColor)) continue;
      let ground: Element | null = control.parentElement;
      while (ground && clear(getComputedStyle(ground).backgroundColor)) {
        ground = ground.parentElement;
      }
      const [light = 1, dark = 0] = [
        luminance(style.borderTopColor),
        luminance(ground ? getComputedStyle(ground).backgroundColor : "canvas"),
      ].sort((a, b) => b - a);
      const contrast = (light + 0.05) / (dark + 0.05);
      if (contrast < 3) {
        weak.push(`${control.id || control.textContent.slice(0, 30)}: ${contrast.toFixed(2)}`);
      }
    }
    return weak;
  });
}

for (const name of Object.keys(PAGES) as PageName[]) {
  for (const forcedColors of ["none", "active"] as const) {
    test(`Feature 010: ${name} fits and is accessible, forced colours: ${forcedColors}`, async ({
      page,
    }) => {
      await page.emulateMedia({ forcedColors });
      await open(page, name);
      await expect(page.locator(".ui-card").first()).toHaveCSS("border-top-style", "solid");
      for (const width of WIDTHS) {
        await setWidth(page, width);
        const where = `${name} at ${String(width)} pixels, forced colours ${forcedColors}`;
        // The rules for names and for the content of fields end where a computer begins.
        const problems = (await layoutProblems(page)).filter(
          (problem) =>
            width < 1024 ||
            !/^((reachable|complete) name:|one line: (h2|span\.name) |width: (the content of|".*" does not fit))/.test(
              problem,
            ),
        );
        expect(problems, where).toEqual([]);
        expect(await tooSmall(page), where).toEqual([]);
        if (forcedColors === "none") expect(await weakBorders(page), where).toEqual([]);
        await expectNoSeriousA11yViolations(page, where);
      }
    });
  }

  test(`Feature 010: with text of 200 %, ${name} keeps everything`, async ({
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
      await open(page, name);
      // From 2048 pixels on, this text size has the layout of a computer.
      for (const width of [...WIDTHS, 2100]) {
        await setWidth(page, width);
        const where = `${name} at ${String(width)} pixels, 200 %`;
        // The same exceptions as in feature 007: names, titles and the content of a
        // field may take less room, and a computer shortens names.
        const problems = (await layoutProblems(page)).filter(
          (problem) =>
            !/^((reachable|complete) name:|one line: (h2|h3|span\.name|span\.ui-month-nav__label) |width: (p\.app-topbar__title |the content of|".*" does not fit))/.test(
              problem,
            ),
        );
        expect(problems, where).toEqual([]);
        await expectNoSeriousA11yViolations(page, where);
      }
    } finally {
      await browser.close();
    }
  });
}
