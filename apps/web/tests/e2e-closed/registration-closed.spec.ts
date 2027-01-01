import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { PASSWORD, uniqueEmail } from "../support/account.js";
import { layoutProblems, setWidth } from "../support/layout.js";
import { LOOK_WIDTHS, tooSmall, weakBorders, withoutComputerExceptions } from "../support/look.js";

/**
 * Feature 012, User Story 2: registration is closed. Runs against a build made
 * without the flag, on a server that has it (playwright.closed.config.ts).
 */

/** The names of everything the Tab key reaches, from the top of the page. */
async function tabStops(page: Page): Promise<string[]> {
  const stops: string[] = [];
  for (let press = 0; press < 20; press += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const label = element instanceof HTMLInputElement ? element.labels?.[0] : element;
      const { outlineStyle, boxShadow } = getComputedStyle(element);
      const framed = outlineStyle !== "none" || boxShadow !== "none";
      return `${label?.textContent ?? ""}${framed ? "" : " (no focus frame)"}`;
    });
    if (stop === null || stops.includes(stop)) break;
    stops.push(stop);
  }
  return stops;
}

test.describe("Feature 012 US2: registration is closed", () => {
  test("the sign-in page has no link to register and still signs in", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { level: 1, name: "Anmelden" })).toBeVisible();

    await expect(page.locator("a[href*='register']")).toHaveCount(0);
    await expect(page.getByText(/Registrieren/)).toHaveCount(0);

    // The form itself still works: the server answers as always.
    await page.getByLabel("E-Mail-Adresse").fill(uniqueEmail("closed"));
    await page.getByLabel("Passwort").fill(PASSWORD);
    await page.getByRole("button", { name: "Anmelden" }).click();
    await expect(page.getByText(/^Anmeldung fehlgeschlagen/)).toBeVisible();
  });

  test("the registration page says that it is closed and leads to the sign-in page", async ({
    page,
  }) => {
    await page.goto("/register");

    await expect(
      page.getByRole("heading", { level: 1, name: "Registrierung geschlossen" }),
    ).toBeVisible();
    await expect(
      page.getByText("Zurzeit können keine neuen Konten erstellt werden."),
    ).toBeVisible();
    await expect(page.locator("main").locator("form, input, button")).toHaveCount(0);

    await page.getByRole("link", { name: "Zur Anmeldung" }).click();
    await page.waitForURL("**/sign-in");
  });

  test("the server refuses a registration that is sent directly", async ({ request }) => {
    const answers = [];
    for (const data of [
      { email: uniqueEmail("closed"), password: PASSWORD, displayName: "Stranger" },
      { email: "not-an-address" },
    ]) {
      const response = await request.post("/api/trpc/auth.register", { data });
      expect(response.status()).toBe(403);
      expect(response.headers()["set-cookie"]).toBeUndefined();
      answers.push(await response.text());
    }

    expect(answers[0]).toContain("REGISTRATION_CLOSED");
    expect(answers[1]).toBe(answers[0]);
  });

  test("both pages can be used with the keyboard alone", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await tabStops(page)).toEqual([
      "Zum Inhalt springen",
      "E-Mail-Adresse",
      "Passwort",
      "Anmelden",
    ]);

    await page.goto("/register");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await tabStops(page)).toEqual(["Zum Inhalt springen", "Zur Anmeldung"]);
  });

  for (const path of ["/sign-in", "/register"]) {
    test(`${path} passes the accessibility scan and fits every width`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSeriousA11yViolations(page, `${path}, registration closed`);

      for (const width of LOOK_WIDTHS) {
        await setWidth(page, width);
        const problems = [
          ...withoutComputerExceptions(await layoutProblems(page), width),
          ...(await tooSmall(page, "main")),
          ...(await weakBorders(page, "main")),
        ];
        expect.soft(problems, `${path} at ${String(width)} pixels`).toEqual([]);
      }
    });
  }
});
