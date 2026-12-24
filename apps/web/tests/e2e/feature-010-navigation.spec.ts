import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { layoutProblems, openMenu, setWidth } from "../support/layout.js";
import { createLayoutWorkspace, signInWith, type LayoutWorkspace } from "../support/months.js";

/**
 * Feature 010, User Story 4: the navigation with icons, in a light column on a
 * computer and behind the menu button below 1024 pixels (FR-001 to FR-009).
 * What the menu does there is tested by feature-007-navigation.spec.ts.
 */

const COMPUTER = { width: 1280, height: 800 };

/** The seven pages in the order of the navigation. */
const ENTRIES = [
  { name: "Übersicht", path: "/dashboard" },
  { name: "Monatsplan", path: "/plan" },
  { name: "Verpflichtungen", path: "/commitments" },
  { name: "Überweisungen", path: "/transfers" },
  { name: "Konten", path: "/settings/accounts" },
  { name: "Kategorien", path: "/settings/categories" },
  { name: "Datenverwaltung", path: "/settings/data" },
];

const navigation = (page: Page) => page.getByRole("navigation", { name: "Hauptnavigation" });
const entry = (page: Page, name: string) =>
  navigation(page).getByRole("link", { name, exact: true });
const signOut = (page: Page) => page.getByRole("button", { name: "Abmelden" });
const skipLink = (page: Page) => page.getByRole("link", { name: "Zum Inhalt springen" });

// Also when the project is a phone: the size is set here.
test.use({ viewport: COMPUTER });
test.describe.configure({ mode: "parallel" });

let workspace: LayoutWorkspace;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL: baseURL ?? "" });
  workspace = await createLayoutWorkspace(request);
  await request.dispose();
});

test.beforeEach(async ({ page }) => {
  await signInWith(page, workspace);
});

/** Opens a page and waits until its title, and so the page itself, is there. */
async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator("h1")).toBeAttached();
}

/** All nine pages after signing in. */
function pagesInShell(): string[] {
  return [
    ...ENTRIES.map(({ path }) => path),
    "/commitments/new",
    `/commitments/${workspace.commitmentId}`,
  ];
}

/**
 * The contrast of an element's border to its own ground and to the ground
 * around it, whichever is lower. The browser draws the colours, so any way of
 * writing them can be compared.
 */
async function borderContrast(element: Locator): Promise<number> {
  return element.evaluate((node) => {
    const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (pen === null) throw new Error("no canvas");
    const pixel = (colour: string) => {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = colour;
      pen.fillRect(0, 0, 1, 1);
      return [...pen.getImageData(0, 0, 1, 1).data];
    };
    const luminance = (colour: string) => {
      const [red = 0, green = 0, blue = 0] = pixel(colour)
        .map((part) => part / 255)
        .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const groundOf = (start: Element | null) => {
      for (let part = start; part; part = part.parentElement) {
        const colour = getComputedStyle(part).backgroundColor;
        if (pixel(colour)[3] !== 0) return colour;
      }
      return "white";
    };
    const border = luminance(getComputedStyle(node).borderTopColor);
    const contrasts = [groundOf(node), groundOf(node.parentElement)].map((colour) => {
      const ground = luminance(colour);
      return (Math.max(border, ground) + 0.05) / (Math.min(border, ground) + 0.05);
    });
    return Math.min(...contrasts);
  });
}

test("Feature 010: a computer has a column with everything and no top bar", async ({ page }) => {
  for (const path of pagesInShell()) {
    await open(page, path);
    await expect(page.locator(".app-topbar"), path).toBeHidden();
    await expect(page.getByRole("button", { name: "Menü", exact: true })).toHaveCount(0);

    const column = await navigation(page).boundingBox();
    expect([column?.x, column?.y, column?.width, column?.height], path).toEqual([0, 0, 232, 800]);
    await expect(entry(page, "Finanzplaner"), "the name of the app").toBeVisible();
    for (const { name } of ENTRIES) {
      await expect(entry(page, name), `${path}: ${name}`).toBeVisible();
      const icon = entry(page, name).locator("svg");
      await expect(icon, `${name} has an icon`).toBeVisible();
      await expect(icon, "which says nothing by itself").toHaveAttribute("aria-hidden", "true");
    }
    await expect(navigation(page).getByText("E2E Test"), "the user").toBeVisible();
    await expect(signOut(page), "one way to sign out").toHaveCount(1);
    await expect(signOut(page)).toBeInViewport({ ratio: 1 });
  }
});

test("Feature 010: the open page is marked by more than colour", async ({ page }) => {
  await open(page, "/settings/data");
  for (const { name, path } of ENTRIES) {
    await entry(page, name).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(entry(page, name)).toHaveAttribute("aria-current", "page");
    await expect(navigation(page).locator("[aria-current]")).toHaveCount(1);
    await expect(entry(page, name)).toHaveCSS("font-weight", "700");
  }
  await expect(entry(page, "Übersicht"), "the others are not bold").not.toHaveCSS(
    "font-weight",
    "700",
  );

  // A commitment belongs to the list.
  await open(page, "/commitments/new");
  await expect(entry(page, "Verpflichtungen")).toHaveAttribute("aria-current", "page");
});

test("Feature 010: the column stays in view while the page scrolls", async ({ page }) => {
  await open(page, `/commitments/${workspace.commitmentId}`);
  await expect(page.getByRole("heading", { name: "Betragshistorie" })).toBeAttached();
  const scrolled = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    return window.scrollY;
  });
  expect(scrolled, "the page is long enough to scroll").toBeGreaterThan(150);
  expect((await navigation(page).boundingBox())?.y).toBe(0);
  await expect(entry(page, "Übersicht")).toBeInViewport({ ratio: 1 });
  await expect(signOut(page)).toBeInViewport({ ratio: 1 });
});

test("Feature 010: in a window 400 pixels high, the column scrolls by itself", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await open(page, "/commitments/new");
  expect((await navigation(page).boundingBox())?.height).toBe(400);
  await expect(signOut(page)).not.toBeInViewport();

  await signOut(page).focus();
  await expect(signOut(page)).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY), "the page stays where it is").toBe(0);
});

for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
]) {
  test(`Feature 010: at ${String(width)} pixels, the menu button opens the same entries`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, "/dashboard");
    await expect(navigation(page)).toBeHidden();
    await expect(page.locator(".app-topbar__title")).toHaveText("Übersicht");
    // Light, like the column on a computer (FR-002).
    const ground = (element: Locator) =>
      element.evaluate((node) => getComputedStyle(node).backgroundColor);
    const bar = await ground(page.locator(".app-topbar"));

    await openMenu(page);
    expect(await ground(navigation(page))).toBe(bar);
    await expect(navigation(page).getByRole("link")).toHaveText(ENTRIES.map(({ name }) => name));
    for (const { name } of ENTRIES) {
      await expect(entry(page, name).locator("svg"), name).toBeVisible();
    }
  });
}

test("Feature 010: the link to the content appears with the first key press", async ({ page }) => {
  for (const path of ["/dashboard", "/sign-in"]) {
    await open(page, path);
    const top = () =>
      page.locator("main").evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
    expect(await top(), `${path}: no space before`).toBe(0);
    await expect(skipLink(page)).toHaveCSS("clip-path", "inset(50%)");

    await page.keyboard.press("Tab");
    await expect(skipLink(page)).toBeFocused();
    await expect(skipLink(page)).toBeInViewport({ ratio: 1 });
    await expect(skipLink(page)).toHaveCSS("clip-path", "none");
    expect((await skipLink(page).boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await top(), `${path}: nothing moves`).toBe(0);
  }
});

test("Feature 010: the column works with the keyboard", async ({ page }) => {
  await open(page, "/transfers");
  await page.keyboard.press("Tab");
  await expect(skipLink(page)).toBeFocused();
  for (const name of ["Finanzplaner", ...ENTRIES.map((page) => page.name)]) {
    await page.keyboard.press("Tab");
    await expect(entry(page, name)).toBeFocused();
    await expect(entry(page, name), "the focus can be seen").not.toHaveCSS("outline-style", "none");
  }
  await page.keyboard.press("Tab");
  await expect(signOut(page)).toBeFocused();
});

test("Feature 010: no text below 13 pixels and no small target in the navigation", async ({
  page,
}) => {
  for (const path of pagesInShell()) {
    await open(page, path);
    await page.waitForLoadState("networkidle");
    const small = await page.evaluate(() => {
      const found: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (!parent || (node.textContent ?? "").trim() === "") continue;
        // The marks of the design system are the exception of FR-004.
        if (!parent.checkVisibility() || parent.closest("script, style, .pill")) continue;
        const size = parseFloat(getComputedStyle(parent).fontSize);
        if (size < 12.99) found.push(`${(node.textContent ?? "").slice(0, 40)}: ${String(size)}`);
      }
      return found;
    });
    expect(small, path).toEqual([]);
  }
  for (const target of [...(await navigation(page).getByRole("link").all()), signOut(page)]) {
    const box = await target.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  }
});

test("Feature 010: borders of fields and secondary buttons reach 3:1", async ({ page }) => {
  await open(page, "/sign-in");
  expect(await borderContrast(page.getByLabel("E-Mail-Adresse"))).toBeGreaterThanOrEqual(3);

  await open(page, "/settings/data");
  const button = page.getByRole("button", { name: "Daten herunterladen" });
  expect(await borderContrast(button)).toBeGreaterThanOrEqual(3);

  // In a dialog, which has a ground of its own.
  await open(page, "/settings/accounts");
  await page.getByRole("button", { name: "Umbenennen" }).first().click();
  const field = page.getByRole("dialog").getByLabel("Name", { exact: true });
  expect(await borderContrast(field)).toBeGreaterThanOrEqual(3);
});

for (const forcedColors of ["none", "active"] as const) {
  test(`Feature 010: no accessibility violation, forced colours: ${forcedColors}`, async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors });
    await open(page, "/dashboard");
    await expect(page.getByTestId("retrieved-at")).toBeVisible();
    if (forcedColors === "active") {
      // Shadows disappear there, so the border has to show where a card ends.
      const card = page.locator(".ui-card").first();
      await expect(card).toHaveCSS("border-top-style", "solid");
      expect(await borderContrast(card)).toBeGreaterThanOrEqual(3);
      await expect(entry(page, "Übersicht")).toHaveCSS("font-weight", "700");
    }
    for (const width of [320, 390, 768, 1280]) {
      await setWidth(page, width);
      const where = `${String(width)} pixels, forced colours ${forcedColors}`;
      await expectNoSeriousA11yViolations(page, where);
      if (width < 1024) {
        await openMenu(page);
        await expectNoSeriousA11yViolations(page, `${where}, open menu`);
        await page.keyboard.press("Escape");
      }
    }
  });
}

test("Feature 010: with text of 200 %, the navigation is complete", async ({
  playwright,
  baseURL,
}) => {
  // The text size set in the browser, which also moves the limits in rem.
  const browser = await playwright.chromium.launch({
    args: ["--blink-settings=defaultFontSize=32"],
  });
  try {
    const context = await browser.newContext({ baseURL: baseURL ?? "", locale: "de-DE" });
    const page = await context.newPage();
    await signInWith(page, workspace);
    await open(page, "/dashboard");
    // From 2048 pixels on, this text size has room for the column.
    for (const width of [320, 390, 768, 1280, 2100]) {
      await setWidth(page, width);
      await openMenu(page);
      const problems = (await layoutProblems(page)).filter((problem) =>
        /app-sidebar|"(Menü|Abmelden|Finanzplaner)"/.test(problem),
      );
      expect(problems, `at ${String(width)} pixels`).toEqual([]);
      await signOut(page).scrollIntoViewIfNeeded();
      await expect(signOut(page)).toBeInViewport({ ratio: 1 });
      await expectNoSeriousA11yViolations(page, `200 % text at ${String(width)} pixels`);
      await page.keyboard.press("Escape");
    }
  } finally {
    await browser.close();
  }
});
