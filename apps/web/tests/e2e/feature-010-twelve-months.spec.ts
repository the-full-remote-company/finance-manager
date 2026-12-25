import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations, expectTouchTargets } from "../support/a11y.js";
import { firstOfMonth } from "../support/amount-entry.js";
import { layoutProblems, setWidth } from "../support/layout.js";
import {
  createLayoutWorkspace,
  createWorkspace,
  monthAt,
  signInWith,
  type Workspace,
} from "../support/months.js";

/**
 * Feature 010, User Story 3: the overview shows what the next twelve months
 * cost, compared with the income (FR-013, FR-024 to FR-030, SC-005).
 */

const COMPUTER = { width: 1280, height: 900 };
const WIDTHS = [320, 390, 768, 1280];

// Also when the project is a phone: the size is set here.
test.use({ viewport: COMPUTER });
test.describe.configure({ mode: "parallel" });

type Kind = "income" | "expense" | "reserve";
interface Entry {
  name: string;
  minor: string;
  kind?: Kind;
  rhythm?: string;
  /** Months from now: when it is due, and when it starts. */
  due?: number;
  start?: number;
}

async function household(
  request: APIRequestContext,
  label: string,
  entries: Entry[],
): Promise<Workspace & { ids: string[] }> {
  const workspace = await createWorkspace(request, label);
  const sourceAccountId = await workspace.create("accounts.create", { name: "Girokonto" });
  const categories = {
    income: await workspace.create("categories.create", { name: "Gehalt", direction: "income" }),
    expense: await workspace.create("categories.create", { name: "Wohnen", direction: "expense" }),
  };
  const ids: string[] = [];
  for (const { name, minor, kind = "expense", rhythm = "monthly", due, start = -12 } of entries) {
    const direction = kind === "income" ? "income" : "expense";
    ids.push(
      await workspace.create("commitments.create", {
        name,
        direction,
        kind: kind === "reserve" ? "reserve" : "expense",
        categoryId: categories[direction],
        sourceAccountId,
        rhythm,
        ...(due === undefined ? {} : { anchorMonth: monthAt(due) }),
        startDate: firstOfMonth(start),
        initialAmount: { minor, currency: "EUR" },
      }),
    );
  }
  return { ...workspace, ids };
}

/** Every month differs from the one before it, and two months from now is a shortfall. */
const HOUSEHOLD: Entry[] = [
  { name: "Festgehalt", minor: "300050", kind: "income" },
  { name: "Miete", minor: "118033" },
  { name: "Rundfunk", minor: "5508", rhythm: "quarterly", due: 1 },
  { name: "Versicherung", minor: "250060", rhythm: "yearly", due: 2 },
  { name: "Wartung", minor: "9500", rhythm: "half_yearly", due: 3 },
  { name: "Notgroschen", minor: "25000", kind: "reserve" },
];

const plain = (text: string) => text.replace(/\s+/g, " ").trim();
const longMonth = (offset: number) =>
  new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(firstOfMonth(offset)),
  );

const card = (page: Page) => page.locator(".outlook-card");
const image = (page: Page) => card(page).getByRole("img");
const bars = (page: Page) => card(page).locator(".ui-outlook__bar");
const list = (page: Page) => card(page).locator("summary");
const nextMonth = (page: Page) => page.getByRole("button", { name: "Nächster Monat" });

/** The amounts that can be seen above the bars. */
async function shownAmounts(page: Page): Promise<string[]> {
  return card(page)
    .locator(".ui-outlook__amount")
    .filter({ visible: true })
    .evaluateAll((amounts) => amounts.map((amount) => amount.textContent));
}

/** The list, one row per month: month, income, expenses with reserves, the rest. */
async function rows(page: Page): Promise<string[][]> {
  return card(page)
    .locator("tbody tr")
    .evaluateAll((all) =>
      all.map((row) =>
        [...row.querySelectorAll("td")].map((cell) => {
          const amount = cell.querySelector(".ui-outlook__exact") ?? cell;
          return amount.textContent.replace(/\s+/g, " ").trim();
        }),
      ),
    );
}

async function open(page: Page, workspace: Workspace): Promise<void> {
  await signInWith(page, workspace);
  await page.goto("/dashboard");
  await expect(page.getByTestId("retrieved-at")).toBeVisible();
  await expect(card(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const view of ["Kassenwirksam", "Geglättet"]) {
  test(`Feature 010: all twelve amounts equal the summary of their month: ${view}`, async ({
    page,
    request,
  }) => {
    await open(page, await household(request, "equal", HOUSEHOLD));
    await page.getByRole("button", { name: view }).click();
    await expect(image(page)).toBeVisible();
    await list(page).click();
    const listed = await rows(page);
    const above = await shownAmounts(page);
    expect(listed).toHaveLength(12);
    expect(above).toHaveLength(12);

    const cents = (amount: string) => Number(amount.replace(/[^\d-]/g, ""));
    for (let offset = 0; offset < 12; offset += 1) {
      await expect(page.getByRole("navigation", { name: "Monatsnavigation" })).toHaveText(
        longMonth(offset),
      );
      await expect(page.getByTestId("retrieved-at")).toBeVisible();
      const summary = await page
        .locator(".ui-summary__amount dd")
        .evaluateAll((all) => all.map((amount) => amount.textContent.replace(/\s+/g, " ").trim()));
      const [income = "", expenses = "", reserves = "", rest = ""] = summary;
      const [month, listedIncome, spent = "", listedRest] = listed[offset] ?? [];
      expect([month, listedIncome, listedRest]).toEqual([longMonth(offset), income, rest]);
      expect(cents(spent)).toBe(cents(expenses) + cents(reserves));
      expect(above[offset]).toBe(
        new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 }).format(cents(spent) / 100),
      );
      if (offset < 11) await nextMonth(page).click();
    }
    // Choosing another month moved the highlight, not the twelve months.
    expect(await rows(page)).toEqual(listed);
  });
}

test("Feature 010: the chart stands below the summary and names the most expensive month", async ({
  page,
  request,
}) => {
  await open(page, await household(request, "chart", HOUSEHOLD));
  await expect(page.locator(".ui-card h2").first()).toHaveText("Die nächsten zwölf Monate");
  const summary = await page.locator(".ui-summary").boundingBox();
  const chart = await card(page).boundingBox();
  expect(chart?.y).toBeGreaterThan((summary?.y ?? 0) + (summary?.height ?? 0));

  const sentence = `Teuerster Monat: ${longMonth(2)} mit 3.930,93 €`;
  expect(plain(await card(page).locator(".ui-outlook__sentence").innerText())).toBe(sentence);
  const description = plain((await image(page).getAttribute("aria-label")) ?? "");
  expect(description).toContain(`${longMonth(0)} bis ${longMonth(11)}`);
  expect(description).toContain(sentence);

  // A shortfall: stripes, their meaning in words, and the word in the list.
  await expect(bars(page)).toHaveCount(12);
  await expect(bars(page).nth(2)).toHaveClass(/shortfall/);
  await expect(card(page).locator(".ui-outlook__bar--shortfall")).toHaveCount(1);
  await expect(card(page)).toContainText("Gestreifte Balken");
  await list(page).click();
  await expect(card(page).locator("tbody tr").filter({ hasText: "Fehlbetrag" })).toHaveCount(1);

  // The highest bar fills the chart, and the income is a line at its own height.
  const heights = await bars(page).evaluateAll((all) =>
    all.map((bar) => bar.getBoundingClientRect().height),
  );
  expect((heights[0] ?? 0) / (heights[2] ?? 1)).toBeCloseTo(1430.33 / 3930.93, 1);
});

test("Feature 010: another month moves only the highlight, and an earlier one removes it", async ({
  page,
  request,
}) => {
  await open(page, await household(request, "highlight", HOUSEHOLD));
  const highlighted = () =>
    bars(page).evaluateAll((all) =>
      all.flatMap((bar, index) => (bar.classList.contains("ui-tone--strong") ? [index] : [])),
    );
  expect(await highlighted()).toEqual([0]);
  await nextMonth(page).click();
  await expect.poll(highlighted).toEqual([1]);
  const previous = page.getByRole("button", { name: "Vorheriger Monat" });
  await previous.click();
  await previous.click();
  await expect.poll(highlighted).toEqual([]);
  await expect(bars(page)).toHaveCount(12);
});

test("Feature 010: the line follows an income that changes", async ({ page, request }) => {
  await open(
    page,
    await household(request, "income", [
      { name: "Festgehalt", minor: "300000", kind: "income" },
      { name: "Zulage", minor: "100000", kind: "income", start: 6 },
      { name: "Miete", minor: "100000" },
    ]),
  );
  await expect(card(page).locator(".ui-outlook__legend")).toHaveText("Einnahmen 3.000 bis 4.000");
  const places = await card(page)
    .locator(".ui-outlook__income")
    .evaluateAll((all) => all.map((line) => Math.round(line.getBoundingClientRect().top)));
  expect(new Set(places.slice(0, 6)).size).toBe(1);
  expect(new Set(places.slice(6)).size).toBe(1);
  expect(places[6]).toBeLessThan(places[0] ?? 0);
  // All twelve cost the same, so none is the most expensive one.
  await expect(card(page).locator(".ui-outlook__sentence")).toHaveCount(0);
});

test("Feature 010: the list opens and closes with the keyboard", async ({ page, request }) => {
  await open(page, await household(request, "keyboard", HOUSEHOLD));
  await expect(image(page)).toBeVisible();
  const table = card(page).getByRole("table");
  await expect(table).toBeHidden();
  // The chart itself is no stop: the list is next after the choice of view.
  await page.getByRole("button", { name: "Geglättet" }).focus();
  await page.keyboard.press("Tab");
  await expect(list(page)).toBeFocused();
  await expect(list(page), "the focus can be seen").not.toHaveCSS("outline-style", "none");
  await page.keyboard.press("Enter");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveText([
    "Monat",
    "Einnahmen",
    "Ausgaben und Rücklagen",
    "Verfügbar",
  ]);
  await page.keyboard.press("Space");
  await expect(table).toBeHidden();
});

test("Feature 010: while they load or fail, the rest of the overview works", async ({
  page,
  request,
}) => {
  const workspace = await household(request, "states", HOUSEHOLD);
  let answer: "wait" | "fail" | "pass" = "wait";
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/api\/trpc\/dashboard\.outlook\?/, async (route) => {
    if (answer === "wait") await released;
    if (answer === "fail") await route.fulfill({ status: 500, body: "unavailable" });
    else await route.continue();
  });
  await signInWith(page, workspace);
  await page.goto("/dashboard");

  // Loading: the summary does not wait, and the month can be changed.
  await expect(page.locator(".ui-summary__figure")).toBeVisible();
  await expect(card(page).getByRole("status")).toHaveText("Wird geladen …");
  const loading = (await card(page).boundingBox())?.height ?? 0;
  await nextMonth(page).click();
  await expect(page.getByRole("navigation", { name: "Monatsnavigation" })).toHaveText(longMonth(1));
  await expect(page.locator(".ui-summary__figure")).toBeVisible();

  // Failed: a sentence, and choosing the view again tries again.
  answer = "fail";
  release();
  await expect(card(page).getByRole("status")).toHaveText(
    "Die nächsten zwölf Monate konnten nicht geladen werden.",
  );
  await expect(page.locator(".ui-summary__figure")).toBeVisible();
  await expect(page.getByText("Ausgaben nach Kategorie")).toBeVisible();
  await expectNoSeriousA11yViolations(page, "/dashboard without the twelve months");

  answer = "pass";
  await page.getByRole("button", { name: "Geglättet" }).click();
  await expect(image(page)).toBeVisible();
  await page.getByRole("button", { name: "Kassenwirksam" }).click();
  await expect(image(page)).toBeVisible();
  await expect(card(page).getByRole("status")).toHaveText("");
  // Without a shortfall below it, nothing would move at all.
  const ready = (await card(page).boundingBox())?.height ?? 0;
  expect(Math.abs(ready - loading), "the page hardly moves").toBeLessThan(40);
});

test("Feature 010: without any amount, a sentence stands for the chart", async ({
  page,
  request,
}) => {
  // Over since last month, so the twelve months have nothing of it.
  await open(
    page,
    await household(request, "empty", [
      { name: "Umzug", minor: "50000", rhythm: "one_off", due: -1, start: -1 },
    ]),
  );
  await expect(card(page).getByRole("status")).toHaveText(
    "In den nächsten zwölf Monaten sind keine Beträge geplant.",
  );
  await expect(image(page)).toHaveCount(0);
  await expect(list(page)).toHaveCount(0);
  await expectNoSeriousA11yViolations(page, "/dashboard, twelve empty months");
});

test("Feature 010: readable offline after one visit, and a view never seen says so", async ({
  page,
  context,
  request,
}) => {
  await open(page, await household(request, "offline", HOUSEHOLD));
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
    timeout: 15_000,
  });
  // As in us3-offline: once more through the active worker, and time to store it.
  await page.reload();
  await expect(image(page)).toBeVisible();
  await page.waitForTimeout(1000);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.locator(".ui-summary__figure")).toBeVisible();
    await expect(image(page)).toBeVisible();
    await list(page).click();
    expect((await rows(page))[2]).toEqual([longMonth(2), "3.000,50 €", "3.930,93 €", "-930,43 €"]);
    await page.getByRole("button", { name: "Geglättet" }).click();
    await expect(card(page).getByRole("status")).toHaveText(
      "Für die nächsten zwölf Monate liegen keine Offline-Daten vor.",
    );
  } finally {
    await context.setOffline(false);
  }
});

test("Feature 010: no old amounts after a commitment was changed", async ({ page, request }) => {
  const workspace = await household(request, "changed", [{ name: "Miete", minor: "90000" }]);
  await open(page, workspace);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
    timeout: 15_000,
  });
  await page.reload();
  await expect(image(page)).toBeVisible();
  await expect(card(page).locator(".ui-outlook__sentence")).toHaveCount(0);
  await page.waitForTimeout(500);

  await page.goto(`/commitments/${workspace.ids[0] ?? ""}`);
  const single = page.getByRole("region", { name: "Monatsüberschreibungen" });
  await single.locator("#override-month").selectOption(monthAt(3));
  await single.getByRole("textbox", { name: "Betrag", exact: true }).fill("1234,56");
  await single.getByRole("button", { name: "Überschreiben" }).click();
  await expect(single.locator(".ui-list-row .amt")).toHaveCount(1);

  await page.goto("/dashboard");
  await expect(card(page).locator(".ui-outlook__sentence")).toHaveText(
    /Teuerster Monat: .* mit 1\.234,56/,
  );
  expect(await shownAmounts(page)).toEqual([
    ...Array<string>(3).fill("900"),
    "1.235",
    ...Array<string>(8).fill("900"),
  ]);
});

test("Feature 010: a phone shows the highlighted and the most expensive amount only", async ({
  page,
  request,
}) => {
  await open(page, await household(request, "phone", HOUSEHOLD));
  await setWidth(page, 390);
  await expect.poll(() => shownAmounts(page)).toEqual(["1.430", "3.931"]);
  await expect(card(page).locator(".ui-outlook__initial").first()).toBeVisible();
  await expect(card(page).locator(".ui-outlook__short").first()).toBeHidden();
  // What the chart leaves out here, the list has: every month and every amount.
  await list(page).click();
  const listed = await rows(page);
  expect(listed.map(([month]) => month)).toEqual(
    Array.from({ length: 12 }, (_, offset) => longMonth(offset)),
  );
  expect(listed[0]).toEqual([longMonth(0), "3.000,50 €", "1.430,33 €", "1.570,17 €"]);
  await expect(
    card(page).locator("tbody .ui-outlook__exact").filter({ visible: true }),
  ).toHaveCount(36);
  await list(page).click();
  // Below the most expensive one, and beside it, there is no room left.
  await nextMonth(page).click();
  await nextMonth(page).click();
  await expect.poll(() => shownAmounts(page)).toEqual(["3.931"]);

  // Two neighbours of nearly the same height: only the most expensive one stays.
  await page.context().clearCookies();
  await open(
    page,
    await household(request, "neighbours", [
      { name: "Miete", minor: "100000" },
      { name: "Versicherung", minor: "1000", rhythm: "yearly", due: 1 },
    ]),
  );
  await expect.poll(() => shownAmounts(page)).toEqual(["1.010"]);
  await setWidth(page, 1280);
  await expect.poll(async () => (await shownAmounts(page)).length).toBe(12);
});

/** Amounts above the bars that overlap, or reach beyond the card. */
async function amountProblems(page: Page): Promise<string[]> {
  return card(page).evaluate((root) => {
    const place = root.querySelector(".ui-outlook__plot")?.getBoundingClientRect();
    const boxes = [...root.querySelectorAll(".ui-outlook__amount")]
      .filter((amount) => amount.checkVisibility({ visibilityProperty: true }))
      .map((amount) => ({ text: amount.textContent, box: amount.getBoundingClientRect() }));
    const problems: string[] = [];
    if (boxes.length === 0) problems.push("no amount is shown");
    boxes.forEach(({ text, box }, index) => {
      if (box.left < (place?.left ?? 0) - 1 || box.right > (place?.right ?? 0) + 1) {
        problems.push(`${text} reaches beyond the chart`);
      }
      for (const other of boxes.slice(index + 1)) {
        const apart =
          box.right <= other.box.left ||
          other.box.right <= box.left ||
          box.bottom <= other.box.top ||
          other.box.bottom <= box.top;
        if (!apart) problems.push(`${text} overlaps ${other.text}`);
      }
    });
    return problems;
  });
}

async function expectCardFits(page: Page, where: string, wordsMayWrap = false): Promise<void> {
  const problems = (await layoutProblems(page)).filter(
    (problem) =>
      /ui-outlook|ui-card__note|data-table|"(Als Liste|Die nächsten)|the page is/.test(problem) &&
      !(wordsMayWrap && /^one line: (h2|td) /.test(problem)),
  );
  expect(problems, where).toEqual([]);
  expect(await amountProblems(page), where).toEqual([]);
  await expectTouchTargets(page, ".outlook-card summary");
  const small = await card(page).evaluate((root) =>
    [...root.querySelectorAll("*")]
      .filter(
        (part) => part.checkVisibility() && parseFloat(getComputedStyle(part).fontSize) < 12.99,
      )
      .map((part) => part.className),
  );
  expect(small, `${where}: text below 13 pixels`).toEqual([]);
  await expectNoSeriousA11yViolations(page, where);
}

for (const forcedColors of ["none", "active"] as const) {
  test(`Feature 010: the twelve months fit and are accessible, forced colours: ${forcedColors}`, async ({
    page,
    request,
  }) => {
    await page.emulateMedia({ forcedColors });
    // Amounts of eight digits, with a shortfall in every month.
    await open(page, await createLayoutWorkspace(request));
    await list(page).click();
    for (const width of WIDTHS) {
      await setWidth(page, width);
      await expectCardFits(page, `${String(width)} pixels, forced colours ${forcedColors}`);
    }
    if (forcedColors === "active") {
      // The stripes stay, because they are the mark in the chart.
      expect(
        await bars(page)
          .first()
          .evaluate((bar) => getComputedStyle(bar).backgroundImage),
      ).toContain("repeating-linear-gradient");
    }
  });
}

test("Feature 010: the twelve months fit with text of 200 %", async ({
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
    await open(page, workspace);
    await list(page).click();
    for (const width of [...WIDTHS, 2100]) {
      await setWidth(page, width);
      // Title and months are complete, but at this size they may need a second line.
      await expectCardFits(page, `${String(width)} pixels, 200 %`, true);
    }
  } finally {
    await browser.close();
  }
});
