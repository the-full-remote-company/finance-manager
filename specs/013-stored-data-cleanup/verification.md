# Verification: Remove old sign-in attempts and browser copies

All runs on 2027-01-02 with made-up data, PostgreSQL 17 in separate databases, Chromium.

## Before the correction (T005, FR-010)

The new tests failed for the reasons named in the plan:

| Test | Result without the corrections |
|---|---|
| Data answers forbid storing | no setting at all on the self-hosted build |
| Sign-out, account deletion | 13 data answers were still in the browser, the complete export among them |
| Session that ended | the offline copy was still there |
| Answer held back during sign-out | it was written to the offline copy after sign-out |
| Old counts, 4 uses of the limit, a refused attempt, two people at once | all old counts stayed |
| Account deletion | 5 counts of the account stayed |
| Check after a release | accepted answers that may be stored |

One of the new tests only protects a rule: signing in already worked without the right to delete
counts. It failed because the message in the log was missing.

## After the correction (T014)

| Check | Result |
|---|---|
| Type check, code, styles, formatting, boundaries, image pins | pass |
| Unit tests | 575 pass |
| Integration, isolation | 335 and 61 pass |
| Design system checks | pass |
| Interface description | unchanged |
| End-to-end, open registration | 821 of 822 pass, see below |
| End-to-end, closed registration | pass |
| Build for Vercel | passes, and its settings contain `no-store` for everything under `/api/` |

The one failure is the known unstable test of `docs/known-e2e-failures.md`: "a save attempt offline
fails immediately with an explanation, and the input is kept". Alone it passed 12 of 12 times. This
feature does not change that test.

The test of the daily copies (`pnpm test:backup`) ran on GitHub only.

All twelve checks of pull request 26 passed on GitHub on the first run (T016), on commit `2087bd0`.

## How long sign-out takes (T013)

Chromium looks through everything it has stored, for all sites, when a site has its storage emptied.
Measured with a small test server, three times each:

| Files stored by the browser | Without | With |
|---|---|---|
| 100 | 2 to 3 ms | 10 to 14 ms |
| 2,100 | 2 to 4 ms | 122 to 141 ms |
| 8,300 | 2 ms | 500 to 686 ms |
| 25,300 | 2 to 3 ms | 1.4 to 1.6 s |

With a very full browser, sign-out takes more than one second longer. The same applies when the app is
opened without a session. Reported to the owner with the pull request.

## Not tested

- Safari and Firefox. T019 covers the owner's own devices.
- The online app. The check after the release covers it (T018).
