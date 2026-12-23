# Verification: Keep test reports within the free storage

Recorded results. The database `finance` was not used.

## Old reports (T002, T003), 2026-12-22

| | Before | After |
|---|---|---|
| Stored reports | 56 | 1, the exempt one |
| Size together | 3.79 GB | 5.9 MB |
| Period | 90 days | the exempt one still expires on 2027-03-21 |

A run whose report was deleted still has its 12 jobs, its result and its logs.

## Local gates (T006), 2026-12-22

Separate databases for the integration tests, the isolation
tests and each size of the end-to-end tests.

| Check | Result |
|---|---|
| Type check, code check, style check, formatting, image pins | pass |
| Unit tests | 350 pass |
| Integration tests | 264 pass |
| Isolation tests | 61 pass |
| Design system checker and contract | pass |
| OpenAPI document | unchanged |
| Dependency vulnerabilities, from moderate | pass |
| Production build | passes |
| End-to-end, computer | 217 pass, 4 skipped |
| End-to-end, phone | 213 pass, 8 fail |

Seven of the eight failures are exactly the list in `docs/known-e2e-failures.md`. The eighth is
`us3-offline`, "a save attempt offline fails immediately with an explanation, and the input is
kept". It showed the general error text, as described in the verification of feature 007, "Findings
outside the spec", 3: it depends on the load of the computer. Repeated with 2 workers, it passed 10
of 10 times. The change of this feature does not touch the application.

The commands of `pnpm verify` ran one by one and partly at the same time, not through `pnpm verify`
itself, which stops at the first command that fails.

## Trial on GitHub (T007, T008)

Prepared on the local branch `008-trial`. **Not run yet**: the owner opened the pull request first.
Until then, two things are not proven on GitHub:

- **SC-001**, the period of 3 days. The run of the pull request can show it too: its end-to-end job
  fails because of the known failures and uploads a report, unless GitHub refuses the upload.
- **SC-003**, that a refused upload does not count as a cause. Only the trial shows it, or an upload
  that GitHub really refuses.
