# Verification: Merge the pending dependency updates

Recorded results. The database `finance` was not used.

## Before the corrections (T001), 2026-12-23

With the package files and the lockfile of pull request 2 alone, the code check reported the
outdated call. On GitHub, the OpenAPI check and one of 264 integration tests failed because of the
old document. These are the causes named in the specification.

## Local checks (T004), 2026-12-23

Separate databases for the integration tests, the isolation tests and the build. They ran on
PostgreSQL 16, because version 17 was not available there. GitHub uses 17.

| Check | Result |
|---|---|
| Type check, code check, style check, formatting, image pins | pass |
| Unit tests | 354 pass |
| Integration tests | 264 pass |
| Isolation tests | 61 pass |
| Design system checker and contract | pass |
| OpenAPI document | only names and example messages of the errors 400, 401 and 403 differ |
| Dependency vulnerabilities, from moderate | pass |
| Production build | passes, starts and answers the health request |

The end-to-end tests ran on GitHub only. The commands ran one by one for each package, not through
`pnpm verify`.

## Checks on GitHub (T006)

Run on 2026-12-23 for commit `a76f93ca` of pull request 4: 12 of 12 pass (SC-001). End-to-end tests:
602 pass, 4 skipped, 0 fail.

## Success criteria

| Criterion | Result |
|---|---|
| SC-001 | 12 of 12 checks pass |
| SC-002 | 9 of 9 updates, package files and lockfile are identical to pull request 2 |
| SC-003 | No test fails, and no test was removed or changed |
| SC-004 | Outside the named files, only `apps/web/lib/trpc/client.ts` changes |

Still open: whether Dependabot closes pull request 2 after the merge (T008).
