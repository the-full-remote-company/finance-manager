import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { firstOfMonth } from "../support/amount-entry.js";
import { layoutProblems, setWidth } from "../support/layout.js";
import {
  createLayoutWorkspace,
  createWorkspace,
  signInWith,
  type Workspace,
} from "../support/months.js";

/**
 * Feature 010, User Story 1: overview and monthly plan start with what is left
 * and how the income is divided, and the largest amounts come first (FR-010 to
 * FR-012, FR-014, FR-018, FR-019).
 */

const COMPUTER = { width: 1280, height: 800 };
const WIDTHS = [320, 390, 768, 1280];

// Also when the project is a phone: the size is set here.
test.use({ viewport: COMPUTER });
test.describe.configure({ mode: "parallel" });

type Entry = [name: string, category: string, minor: string, kind?: "reserve" | "income"];

const SURPLUS: Entry[] = [
  // Neither by name nor by amount, so that only sorting gives the right order.
  ["Strom", "Wohnen", "8000"],
  ["Fitness", "Freizeit", "5000"],
  ["Miete", "Wohnen", "90000"],
  ["Birnen", "Essen", "5000"],
  ["Äpfel", "Essen", "5000"],
  ["Zeitung", "Bildung", "5000"],
  ["Notgroschen", "Sparen", "20000", "reserve"],
  ["Nebentätigkeit", "Gehalt", "40000", "income"],
  ["Festgehalt", "Gehalt", "300000", "income"],
];

async function household(
  request: Parameters<typeof createWorkspace>[0],
  label: string,
  entries: Entry[],
): Promise<Workspace> {
  const workspace = await createWorkspace(request, label);
  if (entries.length === 0) return workspace;
  const sourceAccountId = await workspace.create("accounts.create", { name: "Girokonto" });
  const categories = new Map<string, string>();
  for (const [name, category, minor, kind] of entries) {
    const direction = kind === "income" ? "income" : "expense";
    const categoryId =
      categories.get(category) ??
      (await workspace.create("categories.create", { name: category, direction }));
    categories.set(category, categoryId);
    await workspace.create("commitments.create", {
      name,
      direction,
      kind: kind === "reserve" ? "reserve" : "expense",
      categoryId,
      sourceAccountId,
      rhythm: "monthly",
      startDate: firstOfMonth(-1),
      initialAmount: { minor, currency: "EUR" },
    });
  }
  return workspace;
}

/** Without the no-break space that the formatter puts before the currency. */
const plain = (text: string) => text.replace(/\s+/g, " ").trim();

const figure = (page: Page) => page.locator(".ui-summary__figure");
const barParts = (page: Page) => page.locator(".ui-summary .ui-share-bar__part");
const card = (page: Page, title: string) =>
  page
    .locator(".ui-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true, level: 2 }) });

/** The four amounts of the summary, as name and amount. */
async function amounts(page: Page): Promise<string[][]> {
  const pairs = page.locator(".ui-summary__amount");
  await expect(pairs).toHaveCount(4);
  return pairs.evaluateAll((nodes) =>
    nodes.map((node) =>
      [...node.querySelectorAll("dt, dd")].map((part) =>
        part.textContent.replace(/\s+/g, " ").trim(),
      ),
    ),
  );
}

async function open(page: Page, workspace: Workspace, path: string): Promise<void> {
  await signInWith(page, workspace);
  await page.goto(path);
  await expect(page.getByTestId("retrieved-at")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const path of ["/dashboard", "/plan"]) {
  test.describe(`Feature 010: the summary on ${path}`, () => {
    test("names what is left first, and expenses and reserves apart", async ({ page, request }) => {
      await open(page, await household(request, "surplus", SURPLUS), path);

      await expect(page.locator(".ui-card").first()).toContainText("Verfügbar");
      expect(plain(await figure(page).innerText())).toBe("2.020,00 €");
      expect(await amounts(page)).toEqual([
        ["Einnahmen", "3.400,00 €"],
        ["Ausgaben", "1.180,00 €"],
        ["Rücklagen", "200,00 €"],
        ["Verfügbar", "2.020,00 €"],
      ]);
      await expect(barParts(page)).toHaveCount(3);
    });

    test("a shortfall is named, has a minus, and leaves nothing in the bar", async ({
      page,
      request,
    }) => {
      const workspace = await household(request, "shortfall", [
        ["Gehalt", "Gehalt", "50000", "income"],
        ["Miete", "Wohnen", "90000"],
        ["Notgroschen", "Sparen", "10000", "reserve"],
      ]);
      await open(page, workspace, path);

      await expect(page.locator(".ui-summary__label")).toHaveText("Fehlbetrag");
      expect(plain(await figure(page).innerText())).toBe("-500,00 €");
      expect((await amounts(page))[3]).toEqual(["Fehlbetrag", "-500,00 €"]);
      // Expenses and reserves fill the bar as 9 to 1.
      const widths = await barParts(page).evaluateAll((parts) =>
        parts.map((part) => part.getBoundingClientRect().width),
      );
      expect(widths).toHaveLength(2);
      expect((widths[0] ?? 0) / (widths[1] ?? 1)).toBeCloseTo(9, 0);
      await expectNoSeriousA11yViolations(page, `${path}, shortfall`);
    });

    test("exactly nothing left is available, and a month without anything has no bar", async ({
      page,
      request,
    }) => {
      const workspace = await household(request, "zero", [
        ["Gehalt", "Gehalt", "90000", "income"],
        ["Miete", "Wohnen", "90000"],
      ]);
      await open(page, workspace, path);
      await expect(page.locator(".ui-summary__label")).toHaveText("Verfügbar");
      expect(plain(await figure(page).innerText())).toBe("0,00 €");
      await expect(barParts(page)).toHaveCount(1);

      await page.context().clearCookies();
      await open(page, await household(request, "nothing", []), path);
      expect(plain(await figure(page).innerText())).toBe("0,00 €");
      expect((await amounts(page)).map(([, amount]) => amount)).toEqual(Array(4).fill("0,00 €"));
      await expect(barParts(page)).toHaveCount(0);
      await expectNoSeriousA11yViolations(page, `${path}, nothing`);
    });
  });
}

test("Feature 010: 'Ausgaben' is one amount on the whole overview", async ({ page, request }) => {
  await open(page, await household(request, "same", SURPLUS), "/dashboard");
  const total = async (title: string) =>
    plain(await card(page, title).locator(".ui-card__total .amt").innerText()).replace(
      /^Ausgabe /,
      "",
    );
  expect(await total("Ausgaben nach Kategorie")).toBe("-1.180,00 €");
  expect((await amounts(page))[1]).toEqual(["Ausgaben", "1.180,00 €"]);
  expect(await total("Rücklagen")).toBe("-200,00 €");
  expect((await amounts(page))[2]).toEqual(["Rücklagen", "200,00 €"]);
});

test("Feature 010: the largest comes first, and reloading keeps the order", async ({
  page,
  request,
}) => {
  const workspace = await household(request, "order", SURPLUS);
  const names = (place: Locator) => place.locator(".ui-list-row__name");

  await open(page, workspace, "/dashboard");
  for (let visit = 0; visit < 2; visit += 1) {
    await expect(names(card(page, "Ausgaben nach Kategorie"))).toHaveText([
      "Wohnen",
      "Essen",
      "Bildung",
      "Freizeit",
    ]);
    await page.reload();
  }

  await open(page, workspace, "/plan");
  for (let visit = 0; visit < 2; visit += 1) {
    await expect(page.locator(".ui-card h2")).toHaveText([
      "Einnahmen",
      "Wohnen",
      "Essen",
      "Bildung",
      "Freizeit",
      "Sparen",
    ]);
    await expect(names(page.locator(".app-content"))).toHaveText([
      "Festgehalt",
      "Nebentätigkeit",
      "Miete",
      "Strom",
      "Äpfel",
      "Birnen",
      "Zeitung",
      "Fitness",
      "Notgroschen",
    ]);
    await page.reload();
  }
});

test("Feature 010: month and view are written and operated the same way", async ({
  page,
  request,
}) => {
  const workspace = await household(request, "month", SURPLUS);
  const month = new Intl.DateTimeFormat("de-DE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  for (const [path, title] of [
    ["/dashboard", "Übersicht"],
    ["/plan", "Monatsplan"],
  ] as const) {
    await open(page, workspace, path);
    // On a computer the title of the page is there, beside month and view.
    const heading = await page.getByRole("heading", { level: 1, name: title }).boundingBox();
    const navigation = page.getByRole("navigation", { name: "Monatsnavigation" });
    const place = await navigation.boundingBox();
    expect(heading?.height, "a title that can be seen").toBeGreaterThan(20);
    expect(place?.x).toBeGreaterThan((heading?.x ?? 0) + (heading?.width ?? 0));
    expect(place?.y).toBeLessThan((heading?.y ?? 0) + (heading?.height ?? 0));

    await expect(navigation).toHaveText(month.format(new Date(firstOfMonth(0))));
    // With the keyboard only, and the focus stays on the arrow.
    const next = navigation.getByRole("button", { name: "Nächster Monat" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(navigation).toHaveText(month.format(new Date(firstOfMonth(1))));
    await expect(next).toBeFocused();
    await expect(next, "the focus can be seen").not.toHaveCSS("outline-style", "none");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const smoothed = page.getByRole("button", { name: "Geglättet" });
    await expect(smoothed).toBeFocused();
    await page.keyboard.press("Space");
    await expect(smoothed).toHaveAttribute("aria-pressed", "true");

    await page.evaluate(() => {
      window.localStorage.removeItem("finance.dashboard.presentation");
    });
  }
});

/** The texts of the page that are at least as large as the available amount. */
async function largerThanFigure(page: Page, only = "*"): Promise<string[]> {
  return page.evaluate((among) => {
    const amount = document.querySelector(".ui-summary__figure");
    if (!amount) return ["no figure"];
    const size = (element: Element) => parseFloat(getComputedStyle(element).fontSize);
    const hidden = (element: Element) => {
      for (let part: Element | null = element; part; part = part.parentElement) {
        if (getComputedStyle(part).clipPath === "inset(50%)") return true;
      }
      return !element.checkVisibility();
    };
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || (node.textContent ?? "").trim() === "") continue;
      if (!parent.matches(among)) continue;
      if (parent.closest("script, style") || amount.contains(parent) || hidden(parent)) continue;
      if (size(parent) >= size(amount)) found.push((node.textContent ?? "").slice(0, 40));
    }
    return found;
  }, only);
}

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

for (const path of ["/dashboard", "/plan"]) {
  for (const forcedColors of ["none", "active"] as const) {
    test(`Feature 010: ${path} fits and is accessible, forced colours: ${forcedColors}`, async ({
      page,
      request,
    }) => {
      // Names of 200 letters and amounts of seven digits, with a shortfall.
      const workspace = await createLayoutWorkspace(request);
      await page.emulateMedia({ forcedColors });
      await open(page, workspace, path);
      for (const width of WIDTHS) {
        await setWidth(page, width);
        const where = `${path} at ${String(width)} pixels, forced colours ${forcedColors}`;
        // The rules for names end where a computer begins. There a long title takes
        // a second line, because it could not be opened.
        const problems = (await layoutProblems(page)).filter(
          (problem) =>
            width < 1024 ||
            !/^((reachable|complete) name:|one line: (h2|span\.name) )/.test(problem),
        );
        expect(problems, where).toEqual([]);
        expect(await tooSmall(page), where).toEqual([]);
        expect(await largerThanFigure(page), `${where}: the largest figure`).toEqual([]);
        await expectNoSeriousA11yViolations(page, where);
        if (forcedColors === "active") {
          // Fills disappear, so a border has to show each part of a bar.
          await expect(barParts(page).first()).toHaveCSS("border-top-style", "solid");
          await expect(barParts(page).first()).not.toHaveCSS(
            "border-top-color",
            await page
              .locator(".ui-card")
              .first()
              .evaluate((node) => {
                return getComputedStyle(node).backgroundColor;
              }),
          );
        }
      }
    });
  }

  test(`Feature 010: with text of 200 %, ${path} keeps its largest figure`, async ({
    playwright,
    request,
    baseURL,
  }) => {
    const workspace = await createLayoutWorkspace(request);
    const browser = await playwright.chromium.launch({
      args: ["--blink-settings=defaultFontSize=32"],
    });
    try {
      const context = await browser.newContext({ baseURL: baseURL ?? "", locale: "de-DE" });
      const page = await context.newPage();
      await open(page, workspace, path);
      for (const width of [...WIDTHS, 2100]) {
        await setWidth(page, width);
        const where = `${path} at ${String(width)} pixels, 200 %`;
        const problems = (await layoutProblems(page)).filter((problem) =>
          /ui-(summary|month-nav__arrow|view-switch|row-end)|\.amt/.test(problem),
        );
        expect(problems, where).toEqual([]);
        // On the narrowest screen, eight digits leave no room for more than this:
        // the largest of the amounts, though smaller than a title.
        expect(await largerThanFigure(page, ".amt, dd"), where).toEqual([]);
        await expectNoSeriousA11yViolations(page, where);
      }
    } finally {
      await browser.close();
    }
  });
}
