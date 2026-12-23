# Quickstart: How to prove that it works

Never use the database `finance`. Use a separate one for tests.

1. **Calculation (FR-002, FR-004)**: `pnpm vitest run --project core packages/core/tests/dashboard` passes.
2. **Both views (FR-001 to FR-006)**: `pnpm vitest run --project integration packages/api/tests/dashboard-month.test.ts` passes.
3. **Test first (FR-007)**: on the commit with the tests and without the corrections, the same two commands fail in the new tests only.
4. **Screens (FR-008)**: `pnpm test:e2e feature-011` passes.
5. **By hand**: create a quarterly commitment of 300 € that is due this month and set this month to 600 €. "Geglättet" shows 200 € in this and the next two months, then 100 €. "Kassenwirksam" shows 600 € in this month only.
6. **Everything (SC-002, SC-003)**: all twelve checks of the pull request are green on GitHub, and no existing test was changed.
