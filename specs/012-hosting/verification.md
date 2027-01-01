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

## Phase 2: rules and decisions, pull request 2

Written on 2027-01-01. No code of the app changed.

| Check | Result |
|---|---|
| Database steps of the README, section "Self-hosted" | Tried in an empty local database with made-up names: role created, rights checked, all database changes applied |
| Articles VII and VIII | Wording unchanged, compared with version 1.1.0 |
| `trial.yml` and `scripts/trial/` | Removed. Nothing refers to them any more, except the documents of this specification |
| Statements about the providers | Read on their pages on 2027-01-01, linked in `docs/processors.md` |
| Types, code, styles, format, image pins, 471 unit tests | No finding |
| 282 integration and 61 isolation tests | Pass. In the first run, one integration test failed because the local owner role was no superuser, unlike in CI. It passes with the same rights as there |
| `verify:design`, `verify:design-system`, OpenAPI | No finding, OpenAPI unchanged |
| End-to-end, phone and computer | 812 pass, 4 are skipped by the tests themselves |
| Production build and build for Vercel | Pass |
| Dependency vulnerability scan | Passes, after `glob` and `js-yaml` were updated in `main` (pull request 20), see 4 below |

The commands are those of `pnpm verify`, run in parts, with PostgreSQL 16 and a separate database.

### Found on the way

1. **Vercel's contract for data processing names only the plans "Pro" and "Enterprise".** Recorded in
   ADR 0016 as a known gap, with the assumption that a purely private use does not need it.
2. **The contract of Databricks for Neon could not be read.** Its page only links to a form for
   signing. Whether it covers the free plan is open.
3. **Old sign-in attempts are never deleted.** The function `pruneRateLimits` exists and is tested, but
   nothing calls it. So hashes of e-mail and network addresses stay, also after the account is deleted
   (Article VIII). It needs its own specification.
4. **The dependency scan was red, on `main` too**, since 2026-12-31: new reports about `glob` and
   `js-yaml`, which are used for building and checking. The owner decided to correct it directly in
   `main` (pull request 20), which is part of this branch.

## Phase 3: registration flag, pull request 3

### Seen to fail first, 2027-01-01

Before the code existed, 11 tests failed, each because the account was created or the error did not exist:
the flag missing, empty, `false`, misspelled, `TRUE`, `true` with a space and `1`; the same answer for a
known, an unknown and an invalid address; no slow work before the refusal; and both tests of the list of
errors. They pass with the code.

### What was checked

| Requirement | Result |
|---|---|
| Only exactly `true` opens (FR-006) | Seven other values refuse, and no table gets a row, not even the one for attempts |
| Same answer for every address (FR-007) | Status and complete answer are identical for a known, an unknown and an invalid address |
| A later change has no effect (research, R2) | The tested build is made with the flag off and **started with the flag on**: still closed |
| Missing flag in the build for Vercel | The function that reads the flag always answers "closed" there. Nothing reads the variable while the app runs |
| Sign-in and registration page | Identical to the images in `preview/` in every pixel, phone and computer |
| Accessibility | No serious or critical finding. Everything fits at 320, 390, 768 and 1280 pixels, with targets of at least 44 pixels |
| Existing tests | Only the list of errors got the new entry. No other expectation changed (SC-006) |

### Local checks, 2027-01-01

| Check | Result |
|---|---|
| Types, code, styles, format, image pins, package boundaries | No finding |
| Unit tests | 471 pass |
| Integration and isolation tests | 293 and 61 pass, 11 of them new |
| End-to-end with closed registration, phone and computer | 12 pass |
| End-to-end with open registration, phone and computer | 812 pass, 4 are skipped by the tests themselves |
| `verify:design`, `verify:design-system`, OpenAPI | No finding, OpenAPI unchanged: it does not list the errors of the app |
| Production build and build for Vercel | Pass |
| Dependency vulnerability scan | No finding |

The commands are those of `pnpm verify`, run in parts, with PostgreSQL 16 and separate databases.

**Keyboard pass**, by script in Chromium, phone and computer, and part of the tests from now on:

- Sign-in page: "Zum Inhalt springen", "E-Mail-Adresse", "Passwort", "Anmelden". Nothing after it.
- Registration page: "Zum Inhalt springen", "Zur Anmeldung".
- Every stop has a visible focus frame.

**Screen reader: open, for the owner** (T026). With VoiceOver on a Mac (Cmd+F5), and a build without the
flag (`REGISTRATION_OPEN=false pnpm build && pnpm start`):

1. Open `/register`. Expected: "Finanzplaner", the heading "Registrierung geschlossen", the sentence, the link "Zur Anmeldung".
2. Follow the link. Expected: the heading "Anmelden", both fields with their names, the button, and no link after it.

### Decisions in phase 3

- **The refusal comes before the input is checked**, as a step in front of `auth.register`. Otherwise an
  invalid address would get another answer than a valid one.
- **Turborepo knows the flag** (`turbo.json`). Without this, it would not pass the variable on to the
  build, and after a change of `.env.local` it would bring back the old build from its cache. So an open
  build could have appeared although the flag was off.
- **The closed registration has its own test run**, `pnpm test:e2e:closed`, because it needs its own
  build. `pnpm test:e2e` starts with it, so the check at GitHub covers both, and the open build is the last
  one in the folder.

## Phase 4: account commands, pull request 4

### Seen to fail first, 2027-01-01

The tests were written against empty commands that do nothing. 30 of 33 failed for the intended reason:
no account, the old password still works, no question asked hidden, no refusal. The other 3 say that a
local address stays as it is, which an empty command fulfils too.

### What was checked

| Requirement | Result |
|---|---|
| The command works with a closed registration (FR-013) | All tests of the commands run without the flag |
| The account is confirmed, and sign-in works at once | Yes. No confirmation link is created |
| The workspace is empty (FR-012) | No account, category, commitment or amount |
| An existing address, also in capitals | The command says so. Every account row is unchanged |
| A short password, two different passwords, an invalid address, an empty name | Refused, nothing written |
| `account:set-password` | The old password is refused, the new one works, all sessions of this account end, another account keeps its session |
| Nothing secret is shown | Checked for both commands with five wrong addresses. Only a code or a fixed sentence appears |
| Owner of the database instead of `app` | Refused before anything else is asked |
| Existing registration tests | Pass unchanged (T028) |

**Tried in a real terminal** with made-up data: both commands through `pnpm`, with the arrow keys after the
hidden question (nothing comes back), Ctrl+C (nothing is written), a pipe (refused) and a server with a
certificate that does not match (refused). Not tried against Neon: that is T045.

### Local checks, 2027-01-01

| Check | Result |
|---|---|
| Types, code, styles, format, image pins, package boundaries | No finding |
| Unit tests | 471 pass |
| Integration and isolation tests | 326 and 61 pass, 33 of them new |
| End-to-end with closed registration, phone and computer | 12 pass |
| End-to-end with open registration, phone and computer | 812 pass, 4 are skipped by the tests themselves |
| `verify:design`, `verify:design-system`, OpenAPI | No finding, OpenAPI unchanged |
| Production build and build for Vercel | Pass |
| Dependency vulnerability scan | No finding |

The commands are those of `pnpm verify`, run in parts, with PostgreSQL 16 and separate databases.

### Decisions in phase 4

- **The commands are in `packages/api/scripts/`**, not in `packages/auth/scripts/` as in the plan. There they
  use the same rules for address, name and password as `auth.register` (`schemas/account.ts`), without a new
  dependency. The shared creation is in `packages/auth/src/create-account.ts` as planned.
- **Online only with a checked certificate.** For every address that is not on this computer, the command
  sets `sslmode=verify-full`, whatever the address says. Without `sslmode`, `pg` would not encrypt at all.
- **Nothing is accepted as an argument or through a pipe**, because it would be stored in the history of the terminal.
- **A new password does not confirm an unconfirmed account.** The command says so.

### Found on the way

**A new password leaves no entry in the audit log.** The log has no type for it, and a new type is a change of
the database, which this feature does not make. Creating the account is recorded as `account_confirmed`. It
needs its own specification.

## Handover

- Phases 1 to 4 are done, so phase 5 can start after the merge of pull request 4. T026 and T031 are the owner's: tick them when the owner has reported them.
- The release action sets `REGISTRATION_OPEN` **while building**, from a GitHub setting. Every value except `true` makes a closed build, a missing one too. `auth.register` then answers with 403 and `REGISTRATION_CLOSED`, which the test of the online app can look for.
- For `docs/operations.md` (T037): `pnpm account:set-password` is the way for a forgotten password. It asks for the address with the role `app`, pooled or direct. After 10 failed sign-ins, the address is blocked for 15 minutes, also with the new password.
- `packages/api/scripts/account.ts` shows how a hidden question works in the terminal, in case the restore (T035) needs one.
- The integration tests run with the flag on (`vitest.config.ts`). A server started by hand for the end-to-end tests needs a build with the flag on.
- `pnpm run vercel` is the Vercel CLI, pinned in the `package.json`. Dependabot does not update it. Its own dependencies are not in the lockfile, so give it only the keys that a step needs.
- `create-app-role.sql` and `verify-roles.sql` are meant for the release too. The role `app` exists once per Neon project and stays after the trial. Its rights in the final database do not: run `create-app-role.sql` there before the first database changes.
- The trial is removed. Its steps are a good start for the release action: `git show 5788964:.github/workflows/trial.yml`, and `scripts/trial/address.mjs` there, which builds the pooled address and hides every part of it in the log.
- The release action reads `decisions/household-exception.json`: `inForce`, and `beforeOpening` with `point`, `settled` and `record`. It should treat a missing or unreadable file as in force.
- Phase 5 replaces the sentence "The release action is part of specification 012" in the README by a link to `docs/operations.md`.
- `pg_dump` 17 refuses a server with version 18. The copies (T034) use the container with 17, so Neon has to run 17 too.
- `pg` warns that `sslmode=require` will check less in a later version. Put `sslmode=verify-full` into the address that the app gets.
- Vercel unpacks an uploaded build on a machine in the USA (`iad1`). It holds code, no data. ADR 0016 names it.
- The log of the Vercel CLI is public and shows the name of the Vercel account.
