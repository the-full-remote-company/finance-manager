# Quickstart: How to prove that it works

Never use the database `finance`. Use a separate one for tests.

1. **Counts (FR-006 to FR-009)**: `pnpm vitest run --project integration packages/api/tests/rate-limit.test.ts packages/api/tests/data-rights-delete.test.ts` passes.
2. **Browser (FR-001 to FR-005)**: `pnpm test:e2e feature-013 us3-offline` passes.
3. **Release check (FR-012)**: `pnpm vitest run --project scripts scripts/tests/release.test.ts` passes.
4. **Test first (FR-010)**: on the commit with the tests and without the corrections, the new tests fail as the plan says.
5. **Everything (SC-005)**: all twelve checks of the pull request are green on GitHub.
6. **Online (SC-004)**: after the release, its last step reports that data answers may not be stored.
7. **By hand, on each device**: sign out of the online app once after the release. This also removes the copies from before.
