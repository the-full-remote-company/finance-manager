import { defineConfig } from "@playwright/test";
import base from "./playwright.config.js";

/**
 * The tests of the closed registration (feature 012, T024). The flag is part of
 * the build, so they need a build of their own.
 *
 * They run before the others (`pnpm test:e2e`), and the last build in `.next`
 * is the one with open registration. The server is started with the flag on:
 * that must not open a build that was made without it (FR-006, FR-020).
 *
 * A running server is never reused, because its `.next` would be replaced.
 */
export default defineConfig({
  ...base,
  testDir: "./apps/web/tests/e2e-closed",
  webServer: {
    command:
      "REGISTRATION_OPEN=false pnpm --filter @finance/web build && REGISTRATION_OPEN=true pnpm --filter @finance/web start",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
