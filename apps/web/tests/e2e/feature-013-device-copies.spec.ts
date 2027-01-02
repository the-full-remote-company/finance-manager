import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { PASSWORD, registerAndConfirm } from "../support/account.js";
import { openMenu } from "../support/layout.js";

/**
 * Feature 013, User Story 1: after sign-out, neither the app nor the browser
 * holds an answer with the person's data (FR-001 to FR-004).
 *
 * There are two places. The offline copy is written by the service worker and
 * deleted by the app. The browser's own storage is written by the browser
 * unless an answer forbids it, and a page can neither list nor delete it.
 */

const OFFLINE_COPY = "dashboard-queries";
const PAGES = [
  "/dashboard",
  "/plan",
  "/commitments",
  "/transfers",
  "/settings/accounts",
  "/settings/categories",
  "/settings/data",
];
/** A file that the browser may keep. It stands for answers from before feature 013. */
const ALLOWED_COPY = "/manifest.webmanifest?from=before";

/** The addresses that the browser can answer from its own storage, without the network. */
async function keptByBrowser(page: Page, addresses: string[]): Promise<string[]> {
  return page.evaluate(async (all) => {
    const kept: string[] = [];
    for (const address of all) {
      try {
        const answer = await fetch(address, { cache: "only-if-cached", mode: "same-origin" });
        if (answer.ok) kept.push(address);
      } catch {
        // Not stored: the browser refuses instead of asking the network.
      }
    }
    return kept;
  }, addresses);
}

async function hasOfflineCopy(page: Page): Promise<boolean> {
  return page.evaluate((name) => caches.has(name), OFFLINE_COPY);
}

/** Registers, opens every page and loads the export. Returns the addresses of all data answers. */
async function useTheApp(page: Page, label: string): Promise<string[]> {
  const addresses = new Set<string>();
  page.on("request", (request) => {
    const { pathname, search } = new URL(request.url());
    if (request.method() === "GET" && pathname.startsWith("/api/")) {
      addresses.add(pathname + search);
    }
  });

  await registerAndConfirm(page, { prefix: "copies", label, displayName: "Copies Test" });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const created = await page.request.post("/api/trpc/accounts.create", {
    data: { name: "Girokonto" },
  });
  expect(created.ok(), await created.text()).toBe(true);

  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
  }
  await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Daten herunterladen" }).click(),
  ]);

  await page.evaluate((address) => fetch(address).then((answer) => answer.text()), ALLOWED_COPY);
  expect(await keptByBrowser(page, [ALLOWED_COPY])).toEqual([ALLOWED_COPY]);
  await expect.poll(() => hasOfflineCopy(page)).toBe(true);

  const all = [...addresses];
  for (const name of ["dashboard.month", "accounts.list", "dataRights.export"]) {
    expect(
      all.some((address) => address.includes(name)),
      name,
    ).toBe(true);
  }
  return all;
}

async function expectNothingLeft(page: Page, addresses: string[]): Promise<void> {
  expect(await hasOfflineCopy(page)).toBe(false);
  expect(await keptByBrowser(page, [...addresses, ALLOWED_COPY])).toEqual([]);
}

async function signOut(page: Page): Promise<void> {
  await openMenu(page);
  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL("**/sign-in");
}

test.describe("013: nothing stays on the device after sign-out", () => {
  test("every data answer forbids storing it", async ({ request }) => {
    const answers = {
      "/api/trpc/auth.session?input=%7B%7D": 200,
      "/api/trpc/accounts.list": 401,
      "/api/trpc/does.not.exist": 404,
      "/api/does-not-exist": 404,
    };
    for (const [address, status] of Object.entries(answers)) {
      const answer = await request.get(address);
      expect(answer.status(), address).toBe(status);
      expect.soft(answer.headers()["cache-control"] ?? "", address).toContain("no-store");
    }
  });

  test("sign-out leaves no copy behind", async ({ page }) => {
    const addresses = await useTheApp(page, "sign-out");
    await signOut(page);
    await expectNothingLeft(page, addresses);
    await expectNoSeriousA11yViolations(page);
  });

  test("account deletion leaves no copy behind", async ({ page }) => {
    const addresses = await useTheApp(page, "delete");
    await page.getByLabel("Passwort bestätigen").fill(PASSWORD);
    await page.getByLabel("Zur Bestätigung").fill("DELETE");
    await page.getByRole("button", { name: "Konto unwiderruflich löschen" }).click();
    await page.waitForURL("**/sign-in");
    await expectNothingLeft(page, addresses);
  });

  test("a session that ended by itself leaves no copy behind", async ({ page, context }) => {
    const addresses = await useTheApp(page, "ended");
    // The browser drops the cookie at the moment the session ends.
    await context.clearCookies();
    await page.goto("/dashboard");
    await page.waitForURL("**/sign-in");
    await expectNothingLeft(page, addresses);
  });

  test("an answer that is still on its way is not stored after sign-out", async ({
    page,
    context,
  }) => {
    const addresses = await useTheApp(page, "late");
    const month = addresses.find((address) => address.includes("dashboard.month"));
    if (!month) throw new Error("no address of a month");

    // The worker refreshes the offline copy in the background. Hold that
    // answer back until the person has signed out.
    let release = (): void => undefined;
    const signedOut = new Promise<void>((resolve) => (release = resolve));
    let held = 0;
    let delivered = 0;
    await context.route("**/api/trpc/dashboard.month*", async (route) => {
      const answer = await route.fetch();
      expect(answer.status()).toBe(200);
      held += 1;
      await signedOut;
      await route.fulfill({ response: answer });
      delivered += 1;
    });
    await page.evaluate((address) => fetch(address).then((answer) => answer.text()), month);
    await expect.poll(() => held).toBe(1);

    await signOut(page);
    expect(await hasOfflineCopy(page)).toBe(false);
    release();
    await expect.poll(() => delivered).toBe(1);
    // Time for the worker to write, if it did.
    await page.waitForTimeout(1000);
    expect(await hasOfflineCopy(page)).toBe(false);
  });
});
