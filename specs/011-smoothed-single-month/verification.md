# Verification: Spread the amount of a single month in the smoothed view

Recorded results. The database `finance` was not used.

## Before the corrections (T005), 2026-12-23

| Tests | Result |
|---|---|
| Core | 1 new test fails: the leftover amount shows 200 € in the start month. 6 new tests pass already and protect the rule. |
| API | 6 new tests fail: expense, reserve, income, due month before the visible months, amount of 0 €, leftover amount. Example: 100 · 200 · **100 · 100** · 100 € instead of 100 · 200 · **200 · 200** · 100 €. 2 new tests pass already: removing an amount and removing a leftover one. |
| End-to-end | The new test fails on both screen sizes: 100,00 € instead of 200,00 € in the next month. |

All fail for the reasons in the specification.

## Local checks (T008), 2026-12-23

Separate databases for the integration, isolation and end-to-end tests. They ran on PostgreSQL 16,
because version 17 was not available there. GitHub uses 17.

| Check | Result |
|---|---|
| Type check, code check, package boundaries, style check, formatting, image pins | pass |
| Unit tests | 361 pass |
| Integration tests | 272 pass |
| Isolation tests | 61 pass |
| Design system checker and contract | pass |
| OpenAPI document | unchanged after generating it again |
| End-to-end tests with accessibility scan | 604 pass, 4 skipped, 0 fail |
| Production build | passes and starts |

The commands ran one by one, not through `pnpm verify`. The code check ran for the three changed
packages. The end-to-end tests used an installed Chromium of another version than Playwright expects.

## Checks on GitHub (T010)

Run on 2026-12-23 for commit `6d51e5cb` of pull request 6: 12 of 12 pass, end-to-end tests included.

## Success criteria

| Criterion | Result |
|---|---|
| SC-001 | 0 cents of difference for 404 amounts in each of the three rhythms |
| SC-002 | Without a single amount, both corrections leave the calculation as it was. The existing tests for these commitments pass unchanged. No separate comparison of stored data was made |
| SC-003 | All existing tests pass, and none was changed |

Still open: the plan of feature 010 has to follow the corrected rule after the merge (T012).
