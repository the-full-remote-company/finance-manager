import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "../support/a11y.js";
import { registerAndConfirm } from "../support/account.js";
import { openMenu } from "../support/layout.js";

/**
 * T030 (retroactive): App shell — persistent top bar + sidebar navigation.
 *
 * Verifies:
 * - Sidebar links are keyboard-reachable and have correct aria-current state
 * - Sign-out in the top bar redirects to /sign-in
 * - Axe scan on the shell
 */

test.describe("Feature 003: app shell", () => {
  test("sidebar links are reachable and show aria-current on the active page", async ({ page }) => {
    await registerAndConfirm(page, {
      prefix: "shell",
      label: "nav",
      displayName: "Shell Test",
    });

    // The app should land on /dashboard after confirmation
    await page.goto("/dashboard");

    // Dashboard link should be aria-current
    const dashLink = page.locator(".app-sidebar__link", { hasText: "Dashboard" });
    await expect(dashLink).toHaveAttribute("aria-current", "page");

    // Other links should NOT be aria-current
    const commitmentsLink = page.locator(".app-sidebar__link", { hasText: "Verpflichtungen" });
    await expect(commitmentsLink).not.toHaveAttribute("aria-current", "page");

    // Navigate to Verpflichtungen via keyboard-reachable link
    await openMenu(page);
    await commitmentsLink.click();
    await expect(page).toHaveURL(/\/commitments/);
    await expect(commitmentsLink).toHaveAttribute("aria-current", "page");
    await expect(dashLink).not.toHaveAttribute("aria-current", "page");
  });

  test("sign-out button in the top bar redirects to /sign-in and clears the session", async ({
    page,
  }) => {
    await registerAndConfirm(page, {
      prefix: "shell",
      label: "signout",
      displayName: "Shell SignOut",
    });

    await page.goto("/dashboard");
    await openMenu(page);
    await page.getByRole("button", { name: "Abmelden" }).click();
    await page.waitForURL("**/sign-in");

    // Session is gone — /dashboard should redirect back to /sign-in
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("skip link targets #main for keyboard users", async ({ page }) => {
    await registerAndConfirm(page, {
      prefix: "shell",
      label: "skip",
      displayName: "Shell Skip",
    });
    await page.goto("/dashboard");

    const skipLink = page.locator("a", { hasText: "Zum Inhalt springen" });
    await expect(skipLink).toBeAttached();
    await expect(skipLink).toHaveAttribute("href", "#main");
  });

  test("axe scan: app shell with sidebar and top bar", async ({ page }) => {
    await registerAndConfirm(page, {
      prefix: "shell",
      label: "axe",
      displayName: "Shell Axe",
    });
    await page.goto("/dashboard");
    await expectNoSeriousA11yViolations(page);
  });

  test("sidebar Einstellungen group links reach settings pages", async ({ page }) => {
    await registerAndConfirm(page, {
      prefix: "shell",
      label: "settings",
      displayName: "Shell Settings",
    });
    await page.goto("/settings/accounts");

    await openMenu(page);
    const accountsLink = page.locator(".app-sidebar__link", { hasText: "Konten" });
    await expect(accountsLink).toHaveAttribute("aria-current", "page");
  });
});
