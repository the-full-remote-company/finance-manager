import { defineConfig } from "@playwright/test";
import base from "../../../playwright.config";

/**
 * Before/after screenshots for feature 004 (FR-020, research R15). Not part of
 * `pnpm test:e2e`: run it on purpose, with the separate test database, as
 *
 *   SCREENS_LABEL=before-main pnpm exec playwright test \
 *     --config specs/004-adopt-design-system-release/screens/screens.config.ts
 *
 * Images go to `screens/out/<label>/<project>/`, which git ignores. They are
 * never committed.
 */
export default defineConfig({
  ...base,
  testDir: ".",
  outputDir: "./out/.playwright",
  reporter: [["list"]],
  workers: 1,
  projects: (base.projects ?? []).map((project) =>
    project.name === "desktop"
      ? { ...project, use: { ...project.use, viewport: { width: 1280, height: 800 } } }
      : project,
  ),
});
