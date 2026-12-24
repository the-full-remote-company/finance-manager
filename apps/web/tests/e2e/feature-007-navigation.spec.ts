import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { layoutProblems, openMenu } from "../support/layout.js";
import { createLayoutWorkspace, signInWith, type LayoutWorkspace } from "../support/months.js";

/**
 * Feature 007, User Story 2: every page can be reached with the thumb, and the
 * top of the screen always says which page is open
 * (specs/007-phone-layout/contracts/navigation.md).
 */

const SIZES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  // A phone held sideways: the menu is longer than the screen.
  { width: 844, height: 390 },
];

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

const menuButton = (page: Page) => page.getByRole("button", { name: "Menü", exact: true });
const navigation = (page: Page) => page.getByRole("navigation", { name: "Hauptnavigation" });
const entry = (page: Page, name: string) => navigation(page).getByRole("link", { name });
const signOut = (page: Page) => page.getByRole("button", { name: "Abmelden" });
const title = (page: Page) => page.locator(".app-topbar__title");
const content = (page: Page) => page.locator(".app-content");

// The tests do not depend on each other. Every worker has a workspace of its own.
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

/** All nine pages after signing in, with the name the top bar must show. */
function pagesWithTopBar(): { name: string; path: string }[] {
  return [
    ...ENTRIES,
    { name: "Neue Verpflichtung", path: "/commitments/new" },
    { name: "Verpflichtung bearbeiten", path: `/commitments/${workspace.commitmentId}` },
  ];
}

/** The element can be seen: it is on the screen, and nothing lies over it. */
async function expectUncovered(element: Locator, message: string): Promise<void> {
  const covered = await element.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const middle = box.left + Math.min(box.width, window.innerWidth) / 2;
    for (const y of [box.top + 2, box.top + box.height / 2]) {
      const top = document.elementFromPoint(middle, y);
      if (top === null || !(node.contains(top) || top.contains(node))) {
        return `${top?.outerHTML.slice(0, 80) ?? "nothing"} at ${String(Math.round(y))}`;
      }
    }
    return null;
  });
  expect(covered, message).toBeNull();
}

for (const viewport of SIZES) {
  const size = `${String(viewport.width)} x ${String(viewport.height)}`;

  test.describe(`Feature 007: navigation at ${size}`, () => {
    test.use({ viewport, hasTouch: true });

    test("the page has the full width, and the menu takes none of it", async ({ page }) => {
      await open(page, "/dashboard");
      await expect(navigation(page)).toBeHidden();
      const box = await content(page).boundingBox();
      expect(box?.x, "left edge of the content").toBe(0);
      expect(box?.width, "width of the content").toBe(viewport.width);
    });

    test("two taps lead to every page, which is then named and marked", async ({ page }) => {
      await open(page, "/settings/data");
      for (const { name, path } of ENTRIES) {
        await openMenu(page);
        await expect(navigation(page).getByRole("link")).toHaveText(ENTRIES.map((e) => e.name));
        await entry(page, name).tap();
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(navigation(page), "closed after choosing").toBeHidden();
        await expect(title(page)).toHaveText(name);

        await openMenu(page);
        await expect(entry(page, name)).toHaveAttribute("aria-current", "page");
        await expect(navigation(page).locator("[aria-current]")).toHaveCount(1);
        // Not only by colour: bold, and a bar at the side.
        await expect(entry(page, name)).toHaveCSS("font-weight", "700");
        await expect(entry(page, name)).toHaveCSS("border-left-width", "2px");
      }
    });

    test("the menu offers signing out, once and with the user's name", async ({ page }) => {
      await open(page, "/dashboard");
      await expect(signOut(page), "hidden while the menu is closed").toHaveCount(0);
      await openMenu(page);
      await expect(signOut(page)).toHaveCount(1);
      await expect(navigation(page).getByText("E2E Test")).toBeVisible();
      await signOut(page).scrollIntoViewIfNeeded();
      await expectUncovered(signOut(page), "signing out can be reached");
      await signOut(page).tap();
      await page.waitForURL("**/sign-in");

      // This session is over. The next test needs one of its own.
      const request = page.request;
      workspace = await createLayoutWorkspace(request);
    });

    test("the top bar names the page at every scroll position", async ({ page }) => {
      for (const { name, path } of pagesWithTopBar()) {
        await open(page, path);
        await expect(title(page)).toHaveText(name);
        await page.waitForLoadState("networkidle");
        for (const position of ["top", "bottom"]) {
          if (position === "bottom") {
            await page.evaluate(() => {
              window.scrollTo(0, document.documentElement.scrollHeight);
            });
          }
          const where = `${path}, ${position}`;
          await expect(title(page), where).toBeInViewport({ ratio: 1 });
          await expect(menuButton(page), where).toBeInViewport({ ratio: 1 });
          await expectUncovered(title(page), where);
        }
        // Complete, on one line, and in a bar of 56 pixels.
        const fits = await title(page).evaluate(
          (node) => node.scrollWidth <= node.clientWidth && node.clientHeight < 40,
        );
        expect(fits, `"${name}" fits into the top bar`).toBe(true);
        expect((await page.locator(".app-topbar").boundingBox())?.height).toBe(56);
      }
    });

    test("every page has one title, which is not visible twice", async ({ page }) => {
      for (const { path } of pagesWithTopBar()) {
        await open(page, path);
        const heading = page.getByRole("heading", { level: 1 });
        await expect(heading, path).toHaveCount(1);
        await expect(heading, path).not.toBeEmpty();
        const box = await heading.boundingBox();
        expect(box?.width, `the title in ${path} is for screen readers only`).toBeLessThanOrEqual(
          1,
        );
      }
    });

    test("the menu button says whether the menu is open, and closes it", async ({ page }) => {
      await open(page, "/transfers");
      await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
      const before = await menuButton(page).boundingBox();
      await openMenu(page);
      await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
      const controls = await menuButton(page).getAttribute("aria-controls");
      await expect(navigation(page)).toHaveAttribute("id", controls ?? "missing");
      expect(await menuButton(page).boundingBox(), "stays at the same place").toEqual(before);

      await menuButton(page).tap();
      await expect(navigation(page)).toBeHidden();
      await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
      await expect(menuButton(page)).toBeFocused();
    });

    test("the menu works with the keyboard", async ({ page }) => {
      await open(page, "/transfers");
      await openMenu(page);
      await menuButton(page).focus();
      for (const { name } of ENTRIES) {
        await page.keyboard.press("Tab");
        await expect(entry(page, name)).toBeFocused();
        await expectUncovered(entry(page, name), `${name} can be seen while it has the focus`);
      }
      await page.keyboard.press("Tab");
      await expect(signOut(page)).toBeFocused();
      await expectUncovered(signOut(page), "signing out can be seen while it has the focus");

      // What the menu covers cannot be reached.
      await page.keyboard.press("Tab");
      expect(
        await content(page).evaluate((node) => node.contains(document.activeElement)),
        "the focus is in the covered page",
      ).toBe(false);

      await entry(page, "Übersicht").focus();
      await page.keyboard.press("Escape");
      await expect(navigation(page)).toBeHidden();
      await expect(menuButton(page)).toBeFocused();
    });

    test("choosing the open page and going back close the menu", async ({ page }) => {
      await open(page, "/dashboard");
      await openMenu(page);
      await entry(page, "Monatsplan").tap();
      await expect(page).toHaveURL(/\/plan$/);

      await openMenu(page);
      await entry(page, "Monatsplan").tap();
      await expect(navigation(page)).toBeHidden();
      await expect(page).toHaveURL(/\/plan$/);

      await openMenu(page);
      await page.goBack();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(navigation(page)).toBeHidden();
      await page.goForward();
      await expect(page).toHaveURL(/\/plan$/);
      await expect(title(page)).toHaveText("Monatsplan");
      await expect(navigation(page), "does not open again by itself").toBeHidden();
    });

    test("the page behind the open menu stays where it was", async ({ page }) => {
      await open(page, "/commitments/new");
      // Complete: until then, a late typeface can change the height by a pixel.
      await expect(page.getByRole("button", { name: "Verpflichtung anlegen" })).toBeEnabled();
      // Halfway, because at the end the page could not scroll any further anyway.
      const scrolled = await page.evaluate(async () => {
        await document.fonts.ready;
        const end = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, Math.floor(end / 2));
        return window.scrollY;
      });
      expect(scrolled).toBeGreaterThan(0);
      // A real tap: `click` would scroll the page before it presses the button.
      const button = await menuButton(page).boundingBox();
      await page.touchscreen.tap((button?.x ?? 0) + 20, (button?.y ?? 0) + 20);
      await expect(navigation(page)).toBeVisible();
      await expect(content(page)).toHaveAttribute("inert", "");
      await page.mouse.move(viewport.width / 2, viewport.height / 2);
      await page.mouse.wheel(0, 2000);
      await page.waitForTimeout(200);
      await page.keyboard.press("Escape");
      expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
    });

    test("turning a tablet closes the menu and keeps what was typed", async ({ page }) => {
      await open(page, "/commitments/new");
      const field = page.locator("form").getByLabel("Name", { exact: true });
      await field.fill("Halb geschrieben");
      await openMenu(page);
      await page.setViewportSize({ width: 1024, height: 768 });
      await expect(menuButton(page)).toHaveCount(0);
      await expect(navigation(page)).toBeVisible();
      await expect(content(page)).not.toHaveAttribute("inert");
      await expect(field).toHaveValue("Halb geschrieben");
      await field.evaluate((input: HTMLInputElement) => {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      });
      await page.keyboard.type("es");
      await expect(field).toHaveValue("Halb geschriebenes");

      await page.setViewportSize(viewport);
      await expect(navigation(page), "stays closed").toBeHidden();
    });

    test("the top bar does not cover what has the focus", async ({ page }) => {
      await open(page, "/commitments/new");
      await page.getByRole("button", { name: "Verpflichtung anlegen" }).focus();
      // Backwards: the page scrolls up, and each field comes in from the top.
      for (let step = 0; step < 14; step += 1) {
        await page.keyboard.press("Shift+Tab");
        const position = await page.evaluate(() => {
          const focused = document.activeElement;
          const bar = document.querySelector(".app-topbar");
          if (!focused || !bar || bar.contains(focused) || focused === document.body) return null;
          return {
            name: focused.id || focused.tagName,
            top: Math.round(focused.getBoundingClientRect().top),
            bar: Math.round(bar.getBoundingClientRect().bottom),
          };
        });
        if (position === null) break;
        expect(position.top, `${position.name} is covered`).toBeGreaterThanOrEqual(position.bar);
      }
    });

    test("a commitment has a way back to the list", async ({ page }) => {
      for (const path of ["/commitments/new", `/commitments/${workspace.commitmentId}`]) {
        await open(page, path);
        const back = content(page).getByRole("link", { name: "Verpflichtungen", exact: true });
        await expect(back, path).toBeVisible();
        const box = await back.boundingBox();
        const form = await page.locator("form").first().boundingBox();
        expect(box?.y ?? Infinity, "above the form").toBeLessThan(form?.y ?? 0);
        await back.tap();
        await expect(page).toHaveURL(/\/commitments$/);
      }
    });

    test("the link to the content takes space only with the focus", async ({ page }) => {
      for (const path of ["/dashboard", "/sign-in"]) {
        await page.goto(path);
        await expect(page.locator("h1")).toBeAttached();
        const top = () =>
          page
            .locator("main")
            .evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
        expect(await top(), `${path}: the page starts at the top`).toBe(0);

        const link = page.getByRole("link", { name: "Zum Inhalt springen" });
        await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport({ ratio: 1 });
        await expectUncovered(link, `${path}: the link can be seen`);
        expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        expect(await top(), `${path}: nothing moves`).toBe(0);
      }
    });

    test("everything in the bar, the menu and the month is at least 44 pixels", async ({
      page,
    }) => {
      const targets = async () =>
        (await layoutProblems(page)).filter((problem) => problem.startsWith("target:"));
      for (const path of ["/dashboard", "/commitments"]) {
        await open(page, path);
        await page.waitForLoadState("networkidle");
        expect(await targets(), path).toEqual([]);
      }
      await openMenu(page);
      expect(await targets(), "open menu").toEqual([]);
    });

    test("no accessibility violation with the menu closed and open", async ({ page }) => {
      await open(page, "/settings/data");
      await expectNoSeriousA11yViolations(page, "menu closed");
      await openMenu(page);
      await expectNoSeriousA11yViolations(page, "menu open");
    });
  });
}

test.describe("Feature 007: navigation on a computer", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("there is no menu, and the navigation is always there", async ({ page }) => {
    for (const { path } of pagesWithTopBar()) {
      await open(page, path);
      await expect(menuButton(page), path).toHaveCount(0);
      await expect(title(page), path).toBeHidden();
      await expect(navigation(page), path).toBeVisible();
      expect((await navigation(page).boundingBox())?.width, path).toBe(232);
      await expect(page.getByRole("link", { name: "Finanzplaner" })).toBeVisible();
      await expect(signOut(page), "one way to sign out").toHaveCount(1);
      await expect(navigation(page).getByText("E2E Test")).toBeVisible();
      await expect(page.getByRole("link", { name: "Zum Inhalt springen" })).toBeVisible();
      await expect(content(page).getByRole("link", { name: "Verpflichtungen" })).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
    }
  });
});
