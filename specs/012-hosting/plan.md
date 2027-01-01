# Implementation Plan: Put the app online for one household

**Branch**: `feature/012-hosting`, from `origin/main` | **Date**: 2026-12-27, approved on 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/012-hosting/spec.md`

## Summary

The app runs on Vercel, the database on Neon, both in Frankfurt and both on their free plans. A
button at GitHub builds the latest `main`, updates the database and uploads the finished build.
Registration is closed by a flag that is fixed while building. The owner creates their account with
a command. Their Mac fetches an encrypted copy of the database every day.

## Technical Context

**Language/Version**: TypeScript 6.0.3, Node.js 22

**Primary Dependencies**: `@node-rs/argon2` 2.2.2 becomes a direct dependency of `apps/web` (already used in `packages/auth`). New tools: Vercel CLI in the release action, pinned to an exact version, and `age` on the owner's Mac for encryption.

**Storage**: PostgreSQL 17 at Neon. No migration, no change of the schema.

**Testing**: Vitest, Playwright, and a trial with made-up data at Neon and Vercel.

**Target Platform**: Vercel and Neon in Frankfurt. The self-hosted build stays and is still checked.

**Constraints**: 0 € a month. No provider-specific code in `packages/`. No key in the repository or its logs.

**Scale/Scope**: 5 pull requests into the feature branch, and one last pull request into `main`.

## Design

### Registration flag (FR-006 to FR-008, FR-020)

- `REGISTRATION_OPEN` is read while building and fixed in the build (research, R2). Only the exact value `true` opens registration. A later change at Vercel has no effect.
- `auth.register` refuses first, before it reads the e-mail address or the database. The new error is `REGISTRATION_CLOSED`. So the answer cannot depend on whether an account exists.
- The pages for signing in and registering get the flag from the server. The texts are in `messages/de.json`, and the pages look like the images of the specification.
- Local development and the automatic tests switch it on: a new line in `.env.example` and in the CI configuration. The owner adds this line to their own `.env.local` once.
- `decisions/household-exception.json` says whether the exception is in force and lists the five points. The release action reads the flag from a GitHub setting, and this file. If the flag is on while the exception is in force, it stops and prints the list.

### Account command (FR-013)

- `pnpm account:create` asks for the address of the database, name, e-mail address and password. Password and address are not shown.
- It uses the same rules as the registration (at least 12 characters, argon2id) and the restricted role `app`, not the owner of the database. The code that creates workspace and account is shared with `auth.register`.
- `pnpm account:set-password` sets a new password and ends all sessions. The instructions for a forgotten password need it.

### Release action (FR-014 to FR-016)

`.github/workflows/release.yml`, started only by hand ("Run workflow"):

1. Stop if the branch is not `main`, or if one of the 12 required checks of its latest commit is not green.
2. Stop with the reminder if registration should be open while the exception is in force.
3. Build with the Vercel CLI. Check that the password library is part of the build.
4. Apply the database changes with the key of the owner role.
5. Upload the build to production in Frankfurt.
6. Test the online app: it answers, the sign-in page opens, a registration is refused.
7. Show the version that is online.

The keys are in the GitHub environment `production`, which accepts only `main`. Pull requests cannot
read them. Two releases cannot run at the same time.

If step 4 fails, the old version stays online. If step 6 fails, the action says so and names the
command for going back. On the free plan, Vercel can only go back to the version directly before.

**New rule for database changes**: the old version keeps running for a moment on the changed
database, and going back does not undo the change. So a change may only add at first. Removing or renaming
follows in a later release. The README says so.

### Copies (FR-009 to FR-011)

- A script runs once a day on the Mac through macOS (`launchd`). If the Mac was asleep, it runs after waking. If it was switched off, it runs after the next login.
- It fetches the content with `pg_dump` from the PostgreSQL container that the project already uses, so Docker has to be running. It encrypts with `age` before anything is written to the disk.
- The Mac stores only the public key for encrypting. The owner keeps the private key in their password manager. **Without it, no copy can be opened.** The address of the database is in the macOS keychain.
- Copies older than 30 days are deleted, but only after a new one was made. If the last copy is older than 7 days, macOS shows a notice.
- `pnpm backup:restore` restores a copy into an empty local database and compares the number of rows of every table. It refuses the database `finance`.

### Database at Neon (FR-004, FR-012)

- Role `app`: created by SQL with a generated password, without the right to bypass row level security. Neon's own role runs the database changes and needs that right (research, R4).
- The app uses the pooled address, database changes and copies use the direct one.
- `packages/db/src/client.ts` gets a listener for dropped connections, because Neon sleeps after 5 minutes.
- The isolation tests run once at Neon, in a separate database `trial`.

## Pull requests

All go into `feature/012-hosting`. Each one starts after the merge of the one before.

| # | Content | Needs from the owner |
|---|---|---|
| 1 | **Trial**: password library, listener, Frankfurt setting, a check that the Vercel build is complete. A temporary action tests Neon and Vercel with made-up data and measures the first page after a break. The documents of this specification are included. | the setup, about 15 minutes, once |
| 2 | **Rules**: ADR 0015 (hosting), ADR 0016 (household exception), constitution 1.2.0, list of processors, list of future features, README with feature branches and database changes. The temporary trial action is removed. | reading and approval |
| 3 | **Registration flag** with its pages and tests | review, because it concerns authentication; screen-reader check of two pages |
| 4 | **Account commands** | review |
| 5 | **Release action, copies and instructions** | trying the copy and the restore on the Mac |
| Last | `feature/012-hosting` into `main` | merge |

Then the owner starts the first release, creates their account, makes a copy and restores it once.
Only after that do they enter real data (FR-010).

**If pull request 1 fails** at Neon or Vercel, the work stops and the owner decides again.

## What the owner sets up

Once, before the merge of pull request 1 ([setup.md](./setup.md)): accounts at Vercel (Hobby) and Neon
(Free) without a payment method, the final project at Neon, the GitHub environment `production` with
three keys, and a ruleset for `feature/**` with the same 12 checks as for `main`.

The trial uses these final accounts (decided by the owner on 2026-12-30). It works in a database of
its own, `trial`, inside the Neon project, and in a Vercel project of its own. The action deletes both
at the end. The final database stays empty, because the isolation tests delete all rows.

Until the trial is over, the environment also accepts `feature/012-hosting`. Then the owner removes
that branch, and only `main` is left (FR-016). There is no real data online in that time.

No key is sent in a chat.

## Tests

| Requirement | Test |
|---|---|
| FR-006, FR-007 | API, written first: closed, missing and misspelled flag refuse; known and unknown address get the same answer and no row is written; with the flag on, all existing tests pass |
| FR-007, User Story 2 | End-to-end against a second build with a closed registration: no link, page with the message, accessibility scan |
| FR-013 | Integration: account is confirmed, sign-in works, workspace is empty, existing address changes nothing |
| FR-014, FR-015, FR-020 | The checks of the release action are a script with unit tests: wrong branch, red check, running check, flag with exception in force, exception ended |
| FR-004 | Isolation tests against the database `trial` at Neon |
| FR-002 | Trial: the answer names the region `fra1` |
| FR-009 to FR-011 | Script test: encrypted file, old copies are deleted, restored database has the same rows. The daily start is tried on the Mac. |
| FR-005 | The existing check "Self-hosted build" stays |

## Constitution Check

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | The app uses a role that is neither owner nor superuser. The isolation tests also run at Neon. |
| II. Money | Not affected | No calculation changes. |
| III. Test-first | Pass | The tests for flag and account come first and are seen to fail. |
| IV. Accessibility | Pass | One new page and one changed page, both in the scan. A keyboard and a screen-reader check are recorded. |
| V. Design system | Pass | Only existing elements. |
| VI. Domain logic | Pass | No business rule in the pages. The interface description gets the new error if it lists errors. |
| VII. Portability | **Exception** | Vercel's free plan beyond development: ADR 0016. The app stays standard Next.js and PostgreSQL. |
| VIII. Personal data | **Exception** | Providers from outside the EU: ADR 0016. Export, deletion and the record of processors stay. |
| IX. Agents | Pass | No check is weakened. The exception is made by a decision record. |

## Known limits

- **A small part runs outside of the Frankfurt setting.** Vercel accepts every request at the location closest to the device and runs the part of the app there that sets the security headers. This part passes the request on and stores nothing. In Germany that is probably Frankfurt, but abroad it can be outside the EU. FR-002 therefore holds for the server functions and the database, and ADR 0016 has to name this.
- When a limit of the free plans is reached, the app can stand still until the next month. Neon and Vercel do not charge for it.
- The copy is only made when the Mac and Docker are running.

## Project Structure

```text
.github/workflows/release.yml
apps/web/vercel.json, next.config.ts, app/(auth)/sign-in, app/(auth)/register, messages/de.json
packages/api/src/errors.ts, routers/auth.ts
packages/auth/src/create-account.ts, scripts/
packages/db/src/client.ts
scripts/release-guard.mjs, scripts/backup/
decisions/0015-*.md, 0016-*.md, household-exception.json
docs/operations.md, docs/processors.md, docs/future-features.md
```

## Complexity Tracking

Two deviations, both from Articles VII and VIII, are covered by the household exception that the
owner approved with the specification on 2026-12-27.
