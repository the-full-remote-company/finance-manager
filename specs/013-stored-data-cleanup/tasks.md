---
description: "Task list for 013-stored-data-cleanup"
---

# Tasks: Remove old sign-in attempts and browser copies

**Input**: Design documents from `/specs/013-stored-data-cleanup/`

**Prerequisites**: [plan.md](./plan.md) (approved on 2027-01-02), [spec.md](./spec.md) (approved on 2027-01-02), [research.md](./research.md), [quickstart.md](./quickstart.md)

**Tests**: Required and written first (FR-010, constitution, Article III).

**Organization**: Grouped by user story, delivered in one pull request.

## Rules for all phases

- Pushing and opening the pull request happen only with the owner's go-ahead. Only the owner merges.
- The database `finance` is not used, and only made-up data appears in tests and results.
- The existing tests for offline reading and the attempt limit are not changed (SC-005).
- Results are recorded in `specs/013-stored-data-cleanup/verification.md`.

## Phase 1: Failing tests

- [ ] T001 [US1] Create `apps/web/tests/e2e/feature-013-device-copies.spec.ts`: data answers forbid storing (success, error, unknown address); nothing is left after opening every page, loading the export and signing out; the same after deleting the account and after a session that ended; a copy that the browser was allowed to keep is gone too; an answer held back during sign-out is not stored; with the accessibility scan (FR-001 to FR-004, FR-011)
- [ ] T002 [P] [US2] Add tests to `packages/api/tests/rate-limit.test.ts` and a new `packages/api/tests/auth/attempt-cleanup.test.ts`: old counts go at every use of the limit, current ones stay, a used-up limit stays used up, signing in works if the app may not delete counts, and the log names no fingerprint or address (FR-006, FR-007, FR-009)
- [ ] T003 [P] [US2] Add tests to `packages/api/tests/data-rights-delete.test.ts`: all counts of the account from two network addresses are gone, those of others stay, and nothing is deleted if this step fails (FR-008)
- [ ] T004 [P] [US1] Add a test to `scripts/tests/release.test.ts`: the check fails if an answer may be stored. Give the imitated answers the new setting (FR-012)
- [ ] T005 Run the new tests, confirm that they fail only for the reasons in the plan, record which ones pass already, and commit them (FR-010)

## Phase 2: User Story 1 - Nothing stays on the device after sign-out (Priority: P1) 🎯 MVP

- [ ] T006 [US1] Forbid storing for all addresses under `/api/` in `apps/web/next.config.ts` (research, R1)
- [ ] T007 [US1] Let a resolver ask for the removal of the browser copies in `packages/api/src/context.ts` and `create-context.ts`, use it in `auth.signOut`, `auth.session` without a session and `dataRights.deleteAccount`, and turn it into the header in `apps/web/app/api/trpc/[trpc]/route.ts` (research, R2)
- [ ] T008 [US1] Create `apps/web/lib/device-copies.ts` and use it at sign-out, account deletion and in `apps/web/lib/use-require-session.ts`
- [ ] T009 [US1] Discard answers in `apps/web/sw.ts` that were requested before a successful change (research, R4)
- [ ] T010 [US1] Add the check to `scripts/release/check-online.mjs`

## Phase 3: User Story 2 - Old sign-in attempts disappear (Priority: P2)

- [ ] T011 [US2] Delete old counts after each count in `packages/api/src/middleware/rate-limit.ts`, in a savepoint (research, R3)
- [ ] T012 [US2] Delete the counts of the account in `packages/api/src/routers/dataRights.ts`

## Phase 4: Proof and pull request

- [ ] T013 Measure how long sign-out takes in Chromium before and after, with filled browser storage. Report it to the owner before the merge if it adds more than one second
- [ ] T014 Run all local checks against a separate database, end-to-end tests and production build included. Confirm that `packages/api/openapi/openapi.json` does not change. Record the results
- [ ] T015 With the owner's go-ahead: push the branch and open the pull request, with the articles it touches
- [ ] T016 Follow the twelve checks on GitHub and solve what fails without weakening a check
- [ ] T017 Record the results, set the status in `spec.md` to implemented and mark the finished tasks

## Phase 5: After the merge, by the owner

- [ ] T018 Start the release. Its last step has to report that data answers may not be stored (SC-004)
- [ ] T019 Sign out once on every device, including one with Safari if it is used, and sign in again. This removes the copies from before the correction

## Order

T001 to T004 → T005 → T006 to T010 → T011, T012 → T013 → T014 → T015 → T016 → T017 → merge by the owner → T018 → T019
