import { defineConfig, devices } from "@playwright/test";
import base from "../../../playwright.config";

/**
 * Images and amounts of every page, for comparing a branch with `main`
 * (feature 010, quickstart step 4). Not part of `pnpm test:e2e`: run it on
 * purpose, against a server of your own with a test database. It never starts
 * one. The server's address is E2E_BASE_URL.
 *
 *   SCREENS_TAKE=before pnpm exec playwright test \
 *     --config specs/010-design-foundation/screens/screens.config.ts
 *
 * Images go to `screens/out/<label>/<width>/`, the amounts to `amounts.txt`
 * beside them. Git ignores `out`. The amounts have a fixed order, so
 * `diff -r --exclude='*.png' out/before out/after` shows every difference.
 * Compare only what was taken in the same month.
 */
if (!/^[a-z0-9-]+$/.test(process.env.SCREENS_TAKE ?? "")) {
  throw new Error("Set SCREENS_TAKE to a label, for example SCREENS_TAKE=before.");
}

const phone = { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } };

export default defineConfig({
  ...base,
  testDir: ".",
  outputDir: "./out/.playwright",
  reporter: [["list"]],
  timeout: 120_000,
  use: { ...base.use, trace: "off", serviceWorkers: "block" },
  projects: [
    { name: "390", use: phone },
    { name: "768", use: { ...phone, viewport: { width: 768, height: 1024 } } },
    {
      name: "1280",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: undefined,
});
