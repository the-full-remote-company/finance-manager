---
description: "Task list for 012-hosting"
---

# Tasks: Put the app online for one household

**Status**: Approved on 2026-12-30. Changed on the same day at the owner's request: one final setup instead of a separate one for the trial

**Input**: [spec.md](./spec.md) (approved on 2026-12-27), [plan.md](./plan.md) (approved on 2026-12-27), [research.md](./research.md), [quickstart.md](./quickstart.md), [setup.md](./setup.md)

**Tests**: Written first for registration and accounts (FR-008, constitution, Article III).

**Organization**: One phase per pull request. Each phase starts in a new thread after the merge of the one before.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel
- **[Owner]**: only the owner can do this
- **_(test first)_**: must be seen to fail for the intended reason before the code is written

## Rules for all phases

- All pull requests go into `feature/012-hosting`, never directly into `main`. Only the owner merges.
- Read `AGENTS.md`, this file, the plan and "Handover" in `specs/012-hosting/verification.md` first.
- The database `finance` is not used. Files, commits, images and logs contain made-up data only, because the repository is public.
- No key appears in a file, a log or a chat. New workflow steps never print the environment.
- No existing test is weakened. The only changed expectation is the closed registration (SC-006).
- Database changes may only add. This feature needs none.
- At the end of a phase: `pnpm verify`, results in `verification.md`, finished tasks ticked, "Handover" updated.

## Phase 1: Trial with made-up data, pull request 1

**Goal**: Prove Neon, Vercel and GitHub together before anything else is built.

- [ ] T001 [Owner] Do the steps in `setup.md`
- [x] T002 Create the branch `feature/012-hosting` from `main`, and add the documents of this specification in `specs/012-hosting/`
- [x] T003 [US1] Add `@node-rs/argon2` 2.2.2 to `apps/web/package.json` (research, R3)
- [x] T004 [P] [US1] _(test first)_ Add a listener for dropped connections to the pool in `packages/db/src/client.ts`. It logs a code, never an address
- [x] T005 [P] [US1] Add `apps/web/vercel.json` with the region `fra1`, and pin the Vercel CLI to an exact version
- [x] T006 [US1] Add a script and a CI step that build the app the way Vercel does and fail if the password library is missing. Show once that it fails without T003 (FR-005, together with the existing self-hosted check)
- [x] T007 Add `packages/db/scripts/create-app-role.sql`: role `app` with a password from outside, `NOBYPASSRLS`, for any database name. `init-roles.sql` stays for local use
- [x] T008 Add the temporary workflow `trial.yml`. It starts with a push to `feature/012-hosting`, because GitHub shows a button only for workflows on `main`. It uses the environment `production`, creates the role and a separate database `trial`, applies the database changes there and stops if the owner role lacks `BYPASSRLS` or `app` has it (research, R4)
- [x] T009 [US1] Let the workflow run the isolation tests against the database `trial`, through the pooled address (FR-004). They delete all rows, so the workflow stops if the database has another name. Tests that need rights Neon does not give are reported, not skipped silently
- [x] T010 [US1] Let the workflow build, upload to Vercel and test: the pages open, an account can be created and signed in, the answer comes from `fra1` (FR-002). Measure the first page after at least 10 minutes without use (SC-003)
- [ ] T011 At the end of the workflow, also after a failure, delete the database `trial` and the Vercel project of the trial, and check that the final database is still empty. Open the pull request, then follow the checks. The trial itself runs after the merge into the feature branch
- [ ] T012 Record the results in `verification.md` and report them. **Stop here if Neon or Vercel fails.** The owner decides again. If both work, the owner removes `feature/012-hosting` from the environment `production`

## Phase 2: Rules and decisions, pull request 2

- [ ] T013 Write `decisions/0015-hosting-on-vercel-and-neon.md`: choice, region, dependence, cost of leaving, results of the trial (FR-017). It answers the open question of ADR 0002
- [ ] T014 Write `decisions/0016-household-exception.md` and `decisions/household-exception.json`: what it deviates from, when it ends, the five points, and that Vercel accepts requests near the device (FR-018, FR-020)
- [ ] T015 Add the section "Temporary exceptions" to the constitution, version 1.2.0, with its change report. Articles VII and VIII keep their wording
- [ ] T016 [P] Write `docs/processors.md`: Vercel, Neon and GitHub with purpose, data and location (FR-019)
- [ ] T017 [P] Write `docs/future-features.md` with "One budget for several accounts" and "Forgot password" (FR-023)
- [ ] T018 [P] Describe feature branches and the rule for database changes in the README, and correct its section "Production deployment" (FR-021, FR-022)
- [ ] T038 Remove `trial.yml` and its scripts, so that a later merge does not start the trial again
- [ ] T019 [Owner] Read and approve both decision records and the change of the constitution

## Phase 3: Registration flag, pull request 3

- [ ] T020 [US2] _(test first)_ API tests: a missing, misspelled or closed flag refuses the registration, a known and an unknown address get the same answer, no row is written (FR-006, FR-007)
- [ ] T021 [US2] Add the flag to `next.config.ts` and one function that reads it. Only `true` opens. Switch it on in `.env.example`, in CI and in the test configuration
- [ ] T022 [US2] Refuse in `auth.register` before anything else, with the new error `REGISTRATION_CLOSED` in `errors.ts`. Update the interface description if it changes
- [ ] T023 [US2] Change the sign-in page and the registration page as in `preview/`, with texts in `messages/de.json`
- [ ] T024 [US2] End-to-end test against a second build with a closed registration, on phone and computer, with the accessibility scan
- [ ] T025 [US2] Record the keyboard check, and show the owner images of both pages
- [ ] T026 [Owner] Review the change of the registration, do the screen-reader check of both pages, and add the flag to `.env.local`

## Phase 4: Account commands, pull request 4

- [ ] T027 [US3] _(test first)_ Integration tests: the account is confirmed, sign-in works, the workspace is empty, an existing address changes nothing, a short password is refused (FR-012, FR-013)
- [ ] T028 [US3] Move the creation of workspace and account from `auth.register` into a shared function. All existing registration tests pass unchanged
- [ ] T029 [US3] Add `pnpm account:create`. It hides password and database address and shows no key in an error
- [ ] T030 [US3] _(test first)_ Add `pnpm account:set-password`, which also ends all sessions
- [ ] T031 [Owner] Review the change

## Phase 5: Release button and copies, pull request 5

- [ ] T032 [US4] _(test first)_ Write `scripts/release-guard.mjs`: only the latest `main`, all 12 checks green, flag and exception fit together, reminder with the five points (FR-014, FR-015, FR-020)
- [ ] T033 [US4] Write `.github/workflows/release.yml` in the order of the plan, only started by hand, only one at a time, with the environment `production`. Database changes before the upload, then the test of the online app. Keys come only from that environment, which allows only `main` (FR-016)
- [ ] T034 [US5] _(test first)_ Write the script for the copies: `pg_dump` from the container, encryption with `age`, deletion after 30 days only after a new copy, notice after 7 days (FR-009, FR-011)
- [ ] T035 [US5] _(test first)_ Write `pnpm backup:restore`. It refuses the database `finance` and compares the rows of every table (FR-010)
- [ ] T036 [US5] Add the daily start on macOS, with a command to install and remove it
- [ ] T037 Write `docs/operations.md`: setup and renewal of the keys, release, going back, copy and restore, forgotten password, opening the app for others
- [ ] T039 [Owner] Install the copies on the Mac and try a copy and a restore with a local database with made-up data

## Phase 6: Into `main` and online

- [ ] T040 Bring changes from `main` into the feature branch, run `pnpm verify` and open the last pull request into `main`
- [ ] T041 [Owner] Merge. Nothing goes online by this
- [ ] T042 [Owner] Check in GitHub that the environment `production` accepts only `main`. The rest of the setup is done since T001
- [ ] T043 [Owner] [US4] Start the first release
- [ ] T044 Check the online app from outside: no registration, encrypted connection, Frankfurt. Record the results (FR-001, SC-002, SC-003, SC-005)
- [ ] T045 [Owner] [US3] Create the account with the command, sign in on phone and computer
- [ ] T046 [Owner] [US5] Make a copy, restore it once and compare (SC-004). **Only then enter real data**
- [ ] T047 Set the status of the specification to implemented, in a small pull request into `main`
- [ ] T048 [Owner] After one month: check that both bills are 0 € (FR-003, SC-001)

## Order

Phase 1 → 2 → 3 → 4 → 5 → 6. The result of the trial (T012) decides whether phase 2 starts.
