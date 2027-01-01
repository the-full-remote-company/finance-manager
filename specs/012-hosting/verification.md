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

**Passed on 2027-01-01**, with the final project at Neon on PostgreSQL 17.12. Two runs came before it:

- 2026-12-30: stopped at the check of the keys, because the address of the database was the pooled one.
- 2026-12-31: passed, but the project at Neon had PostgreSQL 18.7 instead of 17. The owner created it again with 17.

| Check | 2027-01-01, version 17 | 2026-12-31, version 18 |
|---|---|---|
| Database changes as Neon's owner role | Applied | Applied |
| Rights: the owner role has `BYPASSRLS`, `app` does not | Yes | Yes |
| Isolation tests through the pooled address (FR-004) | 61 of 61 pass | 61 of 61 pass |
| Build uploaded to Vercel, password library included | Online | Online |
| Region of the server function (FR-002). The request came from the USA and arrived in `cle1` | `fra1` | `fra1` |
| Create an account, sign in | Work | Work |
| First page after 11 minutes without use (SC-003) | 1.6 seconds | 1.8 seconds |
| First sign-in after it, without a second try. The database had slept | 2.2 seconds | 4.6 seconds |
| Database `trial` and Vercel project deleted, final database empty | Yes | Yes |

## Handover

- Neon and Vercel both work, so phase 2 can start.
- `pnpm run vercel` is the Vercel CLI, pinned in the `package.json`. Dependabot does not update it. Its own dependencies are not in the lockfile, so give it only the keys that a step needs.
- `create-app-role.sql` and `verify-roles.sql` are meant for the release too. The role `app` exists once per Neon project and stays after the trial. Its rights in the final database do not: run `create-app-role.sql` there before the first database changes.
- `trial.yml` and `scripts/trial/` are removed in phase 2 (T038).
- `pg_dump` 17 refuses a server with version 18. The copies (T034) use the container with 17, so Neon has to run 17 too.
- `pg` warns that `sslmode=require` will check less in a later version. Put `sslmode=verify-full` into the address that the app gets.
- Vercel unpacks an uploaded build on a machine in the USA (`iad1`). It holds code, no data. ADR 0016 should name it.
- The log of the Vercel CLI is public and shows the name of the Vercel account.
