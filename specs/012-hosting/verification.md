# Verification: Put the app online for one household

Recorded results, one part per phase. The database `finance` was not used.

## Phase 1: trial, pull request 1

### Seen to fail first, 2026-12-30

| Task | Result |
|---|---|
| T004, dropped connection | Both new tests fail on the old code. The closed connection ends the process ("Uncaught Exception", code `57P01`), and the printed error contains the password of the database. With the listener, only the code is logged and the next query connects again |
| T006, build for Vercel without T003 | The build itself is green. The new check fails and names `@node-rs/argon2` and its Linux binary. With T003 it passes |

### Tried locally with roles like at Neon

PostgreSQL 16, an owner role without superuser rights, but with `CREATEDB`, `CREATEROLE` and `BYPASSRLS`.

| Case | Result |
|---|---|
| `create-app-role.sql`, first and second run | The role is created, then gets the new password |
| The same without a password | Stops |
| `verify-roles.sql`: owner without `BYPASSRLS`; `app` with it; `app` with it through another role | Stops in all three cases |
| Database changes and 61 isolation tests as this owner | Pass |
| Guards of the trial | The tests are refused in any database that is not named `trial`. The trial is refused if the final database has a table |
| `check-app.mjs` against the self-hosted build, with a break of 3 seconds | Creating an account and signing in work |

### Local checks, 2026-12-30

`main` at `4110144` with the changes of this phase, and the scan again after pull request 17. Separate databases, PostgreSQL 16.

| Check | Result |
|---|---|
| Types, code, styles, format, image pins, package boundaries | No finding |
| Unit tests | 471 pass |
| Integration and isolation tests | 282 and 61 pass |
| End-to-end, phone and computer | No test fails in the final setting. In a first run, 10 failed because the local server used another cookie name than CI. They pass with the right one |
| `verify:design`, `verify:design-system`, OpenAPI | No finding, OpenAPI unchanged |
| Production build and build for Vercel | Pass |
| Dependency vulnerability scan | No finding, after `minimatch` was updated in `main` (pull request 17) |

The commands ran one by one, not through `pnpm verify`.

### The trial at Neon and Vercel

Not run yet. It starts with the merge of pull request 1 into `feature/012-hosting`.

## Handover

- Continue only if the part above says that Neon and Vercel both work.
- `pnpm run vercel` is the Vercel CLI, pinned in the `package.json`. Dependabot does not update it. Its own dependencies are not in the lockfile, so give it only the keys that a step needs.
- `create-app-role.sql` and `verify-roles.sql` are meant for the release too. The role `app` exists once per Neon project and stays after the trial. Its rights in the final database do not: run `create-app-role.sql` there before the first database changes.
- `trial.yml` and `scripts/trial/` are removed in phase 2 (T038).
