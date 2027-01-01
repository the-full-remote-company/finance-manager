import { defineConfig } from "vitest/config";

/**
 * Article III coverage floors, enforced here so a drop fails the run rather
 * than a review: 90% lines and branches in packages/core, 70% lines repo-wide.
 *
 * Projects are split so the gates in package.json can address them separately:
 * `core`, `ui` and `auth-unit` need no database; `integration` and `isolation`
 * require the container PostgreSQL and are therefore never part of the fast
 * loop. The isolation project exists as its own gate because Article I forbids
 * merging a tenant-scoped table without its leak test, and a gate that cannot
 * be pointed at is a gate that gets folded into another one and lost.
 */
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "core",
          include: ["packages/core/tests/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        test: {
          name: "auth-unit",
          include: ["packages/auth/tests/**/*.unit.test.ts"],
          environment: "node",
        },
      },
      {
        test: {
          name: "ui",
          include: ["packages/ui/tests/**/*.test.ts", "packages/ui/tests/**/*.test.tsx"],
          environment: "node",
        },
      },
      {
        // No DOM/JSX transform and no coverage instrumentation are wired up
        // for apps/web yet (see the coverage.include note below, T153). This
        // project is deliberately narrow: plain-TS unit tests under
        // apps/web/tests/unit that need neither a database nor a browser
        // environment, such as the VQ-2 transport pin.
        test: {
          name: "web-unit",
          include: ["apps/web/tests/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        // Tests of the repository's own check scripts in scripts/. Their
        // fixtures are written to a temporary folder outside the repository.
        test: {
          name: "scripts",
          include: ["scripts/tests/**/*.test.ts"],
          exclude: ["scripts/tests/backup-roundtrip.test.ts"],
          environment: "node",
        },
      },
      {
        // The copy of the online database and its restore, with the real tools.
        // Needs Docker and `age`, starts two containers of its own (feature 012).
        test: {
          name: "backup",
          include: ["scripts/tests/backup-roundtrip.test.ts"],
          environment: "node",
          testTimeout: 60_000,
        },
      },
      {
        test: {
          name: "integration",
          include: [
            "packages/api/tests/**/*.test.ts",
            "packages/auth/tests/**/*.integration.test.ts",
            "packages/db/tests/**/*.test.ts",
          ],
          exclude: ["packages/db/tests/isolation/**"],
          environment: "node",
          // Closed unless switched on (feature 012, FR-006). The tests of the
          // closed registration take it away again, in register-closed.test.ts.
          env: { REGISTRATION_OPEN: "true" },
          hookTimeout: 60_000,
          testTimeout: 30_000,
          fileParallelism: false,
        },
      },
      {
        test: {
          name: "isolation",
          include: ["packages/db/tests/isolation/**/*.test.ts"],
          environment: "node",
          hookTimeout: 60_000,
          testTimeout: 30_000,
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      // Unit-test coverage: core, auth, ui only. The api and db packages are
      // covered by integration tests (pnpm test:integration) which run against
      // real PostgreSQL; including them here would inflate the denominator with
      // 0%-covered files and make the floor meaningless.
      //
      // apps/web is excluded: the V8 provider still cannot parse JSX and
      // type-only imports in never-executed files without a full Vite transform
      // wired up for every file. The floor must not claim to cover files it
      // cannot parse. T153 noted this; a future component-test project will
      // re-add apps/web once it can be enforced honestly.
      include: [
        "packages/core/src/**/*.ts",
        "packages/auth/src/**/*.ts",
        "packages/ui/src/**/*.{ts,tsx}",
      ],
      exclude: ["**/*.d.ts", "**/index.ts"],
      thresholds: {
        // Article III, repo-wide floor.
        lines: 70,
        // Article III, packages/core floor. Expressed as a glob threshold
        // because Vitest applies coverage globally, not per project: a
        // `coverage` block inside a project entry is silently ignored, which
        // meant the 90% floor was configured but never enforced. Found by
        // reading the report, which listed apps/web files under the "core"
        // project run.
        "packages/core/src/**/*.ts": {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
        },
      },
    },
  },
});
