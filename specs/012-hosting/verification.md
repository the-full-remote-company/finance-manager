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

**Screen reader: done by the owner on 2027-01-02** (T026). With VoiceOver on a Mac (Cmd+F5), and a build without the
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

## Phase 5: release button and copies, pull request 5

### Seen to fail first, 2027-01-01

The tests were written against empty scripts. Each time, they failed for the intended reason:

| Tests | Failed | The others |
|---|---|---|
| Checks in front of a release (T032) | 33 of 35 | Say that a correct situation passes, and compare the list of checks with `ci.yml` |
| Addresses, test of the online app, `release.yml` (T033) | 20 of 22 | Say that nothing secret appears, which an empty file fulfils too |
| Copy, installation, restore (T034 to T036) | 44 of 45 | Says that no notice appears too early |

### What was checked: release action

**Not tried: the action itself at GitHub, and the upload to Vercel.** It can only start from `main`, after
phase 6. Its steps come from the trial, which passed. New are going on after a rollback (`vercel promote`)
and reading the previous version.

| Requirement | Result |
|---|---|
| Only the latest `main`, all 12 checks green (FR-015) | Refused: another branch, an older version, a check that is missing, running, red, skipped, or from another app. The names and the format were compared with the real answer of GitHub for `main` |
| Open registration while the exception is in force (FR-020) | Stops and prints the five points. Also with a missing or broken file, a point without a record, or a point that was removed |
| Built with the value that was checked (FR-006) | Variables that somebody has set at Vercel are deleted before the build |
| Database changes, all or none | Tried with PostgreSQL 17, roles like at Neon and an encrypted connection: of two changes, the second one is wrong. The first one is undone too |
| Certificate of the database | `psql` and the database changes connect with a trusted certificate and refuse another one |
| Test of the online app | Tried against the real build. It fails for an old version, a registration that is not as it should be, and a wrong password of the database. It creates no account, not even with an open registration |
| Keys (FR-016) | Only in the steps that need them, none before the checks. `actionlint` finds nothing |

### What was checked: copies

| Requirement | Result |
|---|---|
| Copy and restore with the real tools (FR-009, FR-010) | PostgreSQL 17 in Docker and `age`, with roles and default rights like at Neon: same rows, policies and rights. **Runs at GitHub for every pull request** (`pnpm test:backup`) |
| Encrypted before it is written | The opened content never touches the disk, neither for the copy nor for the restore |
| Online only with a checked certificate | The container refuses an unknown one and accepts a trusted one |
| A copy that fails | Nothing is saved and no old copy is deleted. Tried: Docker off, connection lost in the middle, no answer, encryption fails, missing rights |
| Deletion after 30 days, notice after 7 (FR-011) | Yes, with files of that age. The notice appears once a day |
| bash 3.2, which macOS has | Tried in a container with 3.2.57 |
| Restore in a real terminal | The private key does not appear |
| Database `finance`, or one with content | Refused |
| Bring a copy back online (`docs/operations.md`) | Tried with a second empty database that belongs to a role like Neon's: same policies and rights, later database changes still work |

**Not tried, because it needs a Mac**: the keychain, the daily start, the notice and Time Machine. That is
T039.

### For the owner: T039

With made-up data, after the merge. It does not touch the database `finance`.

```bash
git switch feature/012-hosting && git pull && pnpm install
brew install age
docker compose up -d db
docker exec finance-db createdb -U owner finance_sample
export DATABASE_URL_OWNER=postgres://owner:owner@localhost:5432/finance_sample
pnpm db:migrate && pnpm db:seed:dev
unset DATABASE_URL_OWNER
age-keygen            # save both lines in the password manager
pnpm backup:install   # address: postgres://owner:owner@localhost:5432/finance_sample
pnpm backup:restore   # Enter, Enter, private key
```

Expected: a notice from macOS, a copy, and at the end "All 13 tables match". Then clean up, so that the
made-up copy does not count as today's copy later:

```bash
pnpm backup:uninstall
rm -r ~/Library/Application\ Support/finance-manager/copies
docker exec finance-db dropdb -U owner finance_restored
docker exec finance-db dropdb -U owner finance_sample
```

Keep the two keys, they are used for the real copies in T046.

### Local checks, 2027-01-01

| Check | Result |
|---|---|
| Types, code, styles, format, image pins, package boundaries | No finding |
| Unit tests | 573 pass, 102 of them new |
| Integration and isolation tests | 326 and 61 pass |
| Copy and restore with the real tools | 5 pass, all new |
| End-to-end with closed registration, phone and computer | 12 pass |
| End-to-end with open registration, phone and computer | 812 pass, 4 are skipped by the tests themselves |
| `verify:design`, `verify:design-system`, OpenAPI | No finding, OpenAPI unchanged |
| Production build and build for Vercel | Pass |
| Dependency vulnerability scan | Passes, one finding of low severity |

The commands are those of `pnpm verify`, run in parts, with PostgreSQL 17 and separate databases. No code of
the app changed.

### Decisions in phase 5

- **The copy is installed outside of the repository**, in `~/Library/Application Support/finance-manager`.
  So it also runs while another branch is checked out. macOS also blocks programs in the background from
  reading "Documents" and the desktop.
- **Checked every hour, copied once a day.** With one fixed time a day, a copy would be skipped for a whole
  day if Docker was not ready at that moment.
- **`pg_dump` runs in a container of its own**, from the image of the project, not in the running container
  as in the plan. Only Docker has to run, not the project.
- **The rows are compared with the copy**, not with the online database, which may have changed since.
- **Two kinds of rights that Neon sets for its own roles are left out** when restoring. They do not exist
  elsewhere, and the restore would stop.
- **Excluded from Time Machine**, which would keep the copies longer than 30 days.
- The scripts of the release are in `scripts/release/`, next to `scripts/release-guard.mjs`.

## Phase 6: into `main` and online

### T040, 2027-01-01

`feature/012-hosting` at `4772aa3` already contained the latest `main` (`1870bb4`), so there was nothing to
merge. The last pull request adds only this record and the ticked task.

| Check | Result |
|---|---|
| Types, code, styles, format, image pins, package boundaries | No finding |
| Unit tests | 573 pass |
| Integration and isolation tests | 326 and 61 pass |
| Copy and restore with the real tools | 5 pass |
| End-to-end with closed registration, phone and computer | 12 pass |
| End-to-end with open registration, phone and computer | 811 pass, 4 are skipped by the tests themselves, 1 failed: the known unstable test below, on the computer view. Repeated alone, it passed 3 times out of 3 |
| `verify:design`, `verify:design-system`, OpenAPI | No finding, OpenAPI unchanged |
| Production build and build for Vercel | Pass |
| Dependency vulnerability scan | Passes, one finding of low severity |

The commands are those of `pnpm verify`, run in parts, with PostgreSQL 17 and separate databases.

"End-to-end and accessibility" is red for `main` at `1870bb4`, because of the known unstable test in
`us3-offline.spec.ts` (`docs/known-e2e-failures.md`). It was the only failure of 812 tests there.

### The first release, 2027-01-01

Started by the owner (T043) after the merge (T041), with 12 green checks on `main`. Passed at the first
try, [run 53214757464](https://github.com/the-full-remote-company/finance-manager/actions/runs/53214757464),
version `6bfbc9d`.

### T044: the online app from outside, 2027-01-01 and 2027-01-02

| Requirement | Result |
|---|---|
| Encrypted connection (FR-001) | Valid certificate. TLS 1.2 and 1.3 work, 1.1 does not. Browsers are told to use only encrypted connections (HSTS, two years). **Not tested**: whether an address with `http://` is redirected, because the test environment cannot open one |
| Security headers | Strict Content-Security-Policy with a new value for every request, no frames, no referrer |
| Frankfurt (FR-002) | The server function runs in `fra1`. The request came from the USA and arrived in `iad1` |
| Closed registration (SC-002) | Empty input, a valid and an invalid address: refused 3 of 3 times, with the same answer. The registration page says that it is closed |
| One manual action, online within 15 minutes (SC-005) | 1 minute 42 seconds |
| First page after several hours within 10 seconds (SC-003) | **Open, see below** |

| Without use for | Sign-in page | First answer with the database |
|---|---|---|
| 6 minutes (after the release) | 1.0 seconds | 1.6 seconds |
| A night | 1.7 seconds | **18.7 seconds** |
| 13 minutes | not measured | 2.4 seconds |
| In use | not measured | 0.3 to 0.5 seconds |

The page itself is fast enough, but the data would have come after 18.7 seconds. The cause is not known.
Neon names a few hundred milliseconds for waking up. It was measured once, so it has to be repeated before
SC-003 counts as met or missed.

### Reported by the owner

| Task | Result |
|---|---|
| T026, screen-reader check of both pages and the flag in `.env.local`, 2027-01-02 | Done |
| T039, copy and restore with made-up data on the Mac, 2027-01-01 | Passed |
| T042, the environment `production` accepts only `main`, 2027-01-02 | Checked |
| T045, account made with the command, sign-in on phone and computer, 2027-01-02 | Worked |
| T046, real copy made and restored, 2027-01-02 | Worked as expected |

### Found on the way

- **The answers of the API may be stored by the browser.** Online they carry `cache-control: public,
  max-age=0, must-revalidate`, the default of Vercel, instead of `no-store`. It needs its own specification.
- **`pnpm backup:install` refuses the public key when the whole line of `age-keygen` is pasted.** It wants only
  the part that begins with `age1`.

## Handover

- All phases are done and the app is online. Open for the owner: T048 (bills, after one month).
- SC-003 has to be measured again after a night without use.
- **Every release needs 12 green checks on `main`.** The unstable test in `docs/known-e2e-failures.md` can turn "End-to-end and accessibility" red. "Re-run failed jobs" is enough if it was that one.
- Going back with `vercel promote` after a rollback could not be tried yet.
- `pg_dump` 17 refuses a server with version 18. A newer PostgreSQL at Neon needs a newer image in `docker-compose.yml` and in `scripts/backup/backup.sh`. A test compares the two. Afterwards run `pnpm backup:install` again.
- The integration tests run with the flag on (`vitest.config.ts`). A server started by hand for the end-to-end tests needs a build with the flag on.
- `pnpm run vercel` is the Vercel CLI, pinned in the `package.json`. Dependabot does not update it. Its own dependencies are not in the lockfile, so give it only the keys that a step needs.
- Vercel unpacks an uploaded build on a machine in the USA (`iad1`). It holds code, no data. ADR 0016 names it.
