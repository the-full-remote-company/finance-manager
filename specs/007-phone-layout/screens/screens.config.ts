import { defineConfig, devices } from "@playwright/test";
import base from "../../../playwright.config";

/**
 * Images of every page before and after a change (feature 007, research R13).
 * Not part of `pnpm test:e2e`: run it on purpose, against a server of your own
 * with a test database. It never starts one. The server's address is
 * E2E_BASE_URL.
 *
 *   SCREENS_TAKE=before      takes the images and keeps them as "before"
 *   SCREENS_COMPARE=before   compares the pages with "before", pixel by pixel
 *
 *   SCREENS_TAKE=before pnpm exec playwright test \
 *     --config specs/007-phone-layout/screens/screens.config.ts
 *
 * Add `--project 1024 --project 1280` to compare the computer layout only.
 * Images go to `screens/out/<label>/<width>/`, which git ignores. Differences
 * are in `screens/out/.playwright/`.
 */
const take = process.env.SCREENS_TAKE;
const compare = process.env.SCREENS_COMPARE;
if ((take === undefined) === (compare === undefined)) {
  throw new Error("Set either SCREENS_TAKE or SCREENS_COMPARE, for example SCREENS_TAKE=before.");
}

const phone = { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } };

export default defineConfig({
  ...base,
  testDir: ".",
  outputDir: "./out/.playwright",
  reporter: [["list"]],
  workers: 1,
  timeout: 120_000,
  snapshotPathTemplate: `{testDir}/out/${take ?? compare ?? ""}/{projectName}/{arg}{ext}`,
  updateSnapshots: take === undefined ? "none" : "all",
  // No difference means none: the default tolerates similar colours.
  expect: { toHaveScreenshot: { threshold: 0, maxDiffPixels: 0 } },
  // Without a service worker, the test sees every answer (screens.spec.ts).
  use: { ...base.use, trace: "off", serviceWorkers: "block" },
  projects: [
    { name: "390", use: phone },
    { name: "768", use: { ...phone, viewport: { width: 768, height: 1024 } } },
    {
      name: "1024",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1024, height: 768 } },
    },
    {
      name: "1280",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: undefined,
});
