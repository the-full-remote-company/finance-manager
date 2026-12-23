---
description: "Task list for 006-repair-main"
---

# Tasks: Repair `main`

**Input**: Design documents from `/specs/006-repair-main/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: MANDATORY. These are defects, so Article III and FR-019 require the failing test first. Article IX and FR-017 forbid weakening any existing test.

**Organization**: Grouped by user story, delivered in four pull requests.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **_(test first)_**: MUST be observed to fail for the intended reason before the implementation starts. A missing module, a missing element for another reason or a type error is not the intended reason.

## Path Conventions

Monorepo layout from [plan.md](./plan.md#project-structure). Results that a person must be able to check later are recorded in `specs/006-repair-main/verification.md`. No personal data and no real amounts go into it.

## Rules for all phases

- Every branch starts from `main` after the previous pull request is merged. Nothing is merged from `claude/cranky-colden-07ba29`, and that worktree is not changed (FR-020).
- `specs/004-adopt-design-system-release/` and the two deleted files in `docs/` stay out of every commit.
- Publishing a branch and opening a pull request happens only with the owner's go-ahead. Only the owner merges.

---

## Phase 1: Setup

**Purpose**: A safe place to work and a known starting point.

- [X] T001 Create branch `006-formatting` from `main` and commit only `specs/006-repair-main/`
- [X] T002 Create a separate local database `finance_006`, and `finance_006_it` for the tests that empty it, with the role rights from `packages/db/scripts/init-roles.sql`, and migrate both. Point `DATABASE_URL` and `DATABASE_URL_OWNER` to them for every run. The normal `finance` database MUST NOT be touched
- [X] T003 Record the baseline in `specs/006-repair-main/verification.md`: commit, result of every command in [quickstart.md](./quickstart.md) step 4 that exists already, and the name and cause of every failing end-to-end run

**Checkpoint**: It is known which checks fail before the first change.

---

## Phase 2: Foundational - Formatting (pull request 1)

**Purpose**: The later changes become readable. Belongs to User Story 4 in content, but comes first (research R9).

- [X] T004 Format the 22 files listed by `pnpm format` outside `.claude/worktrees/` with Prettier, and nothing else. Commit them alone (FR-015). `.prettierignore` stays unchanged
- [X] T005 Compile each of the 22 files before and after T004 and compare the results. Record in `specs/006-repair-main/verification.md` that they are identical. If one differs, stop and report it
- [X] T006 Run type check, unit, integration and isolation tests, the design system check and the OpenAPI check on `006-formatting`, and compare them with T003
- [X] T007 With the owner's go-ahead: publish `006-formatting` and open pull request 1, with the articles it touches. Then wait until the owner has merged it

**Checkpoint**: `pnpm format` finds nothing in files that belong to the repository.

---

## Phase 3: User Story 1 - I always see the month I selected (Priority: P1) 🎯 MVP

**Goal**: Dashboard, plan and transfers show the selected month or say why they do not.

**Independent Test**: Delay or block one month, change months quickly, and compare figures and month on all three pages.

### Reproduce the defects (first commit, tests only)

- [X] T008 [US1] Create branch `006-selected-month` from the updated `main`
- [X] T009 [US1] _(test first)_ Write `apps/web/tests/e2e/feature-006-selected-month.spec.ts` according to [contracts/month-display.md](./contracts/month-display.md), with delayed and blocked answers for single months, for each of the three pages: a neighbouring month answers last (transfers); no figures of another month while loading; several quick changes with answers in a different order; a month that cannot be loaded, also when offline; on the dashboard and in the plan, a quick change between "Kassenwirksam" and "Geglättet" (FR-001, FR-002)
- [X] T010 [US1] Run T009 and record in `specs/006-repair-main/verification.md` that each test fails because figures of another month or view are shown, or because the notice is missing. Commit the tests alone

### Filing the answers

- [X] T011 [US1] _(test first)_ Create `apps/web/lib/use-month-figures.ts` with the signatures only, where the last answer wins as today, and write `apps/web/tests/unit/month-figures.test.ts`: every row of the event table in [data-model.md](./data-model.md), and all 6 orders in which the selected month and its two neighbours can answer (SC-001). Observe assertion failures and record them
- [X] T012 [US1] Implement the filing rules and the hook in `apps/web/lib/use-month-figures.ts` until T011 passes: key of month and view, three states, neighbours loaded in advance within the planning period, a new request when an unavailable month is selected again (research R1). Use the month functions of `packages/core`

### Display

- [X] T013 [P] [US1] Add "Dieser Monat konnte nicht geladen werden." to `apps/web/messages/de.json`, and use the existing "Wird geladen …"
- [X] T014 [US1] Create `apps/web/app/(app)/_components/month-content.tsx`: status region that is always present, the texts from the contract, figures only in the state "ready", unchanged height while loading (FR-003, FR-004, research R2). Depends on T012, T013
- [X] T015 [US1] Use the hook and the component in `apps/web/app/(app)/dashboard/page.tsx`, `apps/web/app/(app)/plan/page.tsx` and `apps/web/app/(app)/transfers/page.tsx`, and remove their own loading code and the three copies of `addMonthString`
- [X] T016 [US1] Add to `apps/web/tests/e2e/feature-006-selected-month.spec.ts`: the scroll position is exactly the same before, during and after loading at a computer's width; a month loaded in advance appears without the loading line (FR-005); a month without amounts differs from one that cannot be loaded; leaving the page while loading causes no error; accessibility scan of the status line. Undo the height rule once and see the scroll test fail
- [X] T017 [US1] Run T009 and T016 at both sizes, and `apps/web/tests/e2e/us3-dashboard.spec.ts`, `us3-offline.spec.ts` and `us6-transfers.spec.ts`. Compare with T003

**Checkpoint**: SC-001 is met on all three pages.

---

## Phase 4: User Story 2 - I can tell a surplus from a shortfall (Priority: P1)

**Goal**: A shortfall reads "Fehlbetrag" with a minus. An income appears as an income everywhere.

**Independent Test**: Create a month with a shortfall and an income with a history, and read both screens in black and white.

### Reproduce the defects (tests only)

- [X] T018 [US2] _(test first)_ Write `apps/web/tests/e2e/feature-006-direction.spec.ts`: 900,00 € of expenses without income read "Fehlbetrag" and `-900,00 €` on the dashboard and in the plan; a surplus and exactly 0,00 € read "Verfügbar" without a minus; the amount history and the single-month amounts of an income show "Einnahme" and a plus, those of an expense stay as they are, also while the direction in the form is changed but not saved. Run it, record the reasons for failing in `specs/006-repair-main/verification.md`, and commit the tests alone

### Implementation

- [X] T019 [P] [US2] _(test first)_ Create `apps/web/lib/format-balance.ts` with the behaviour of today (no sign) and write `apps/web/tests/unit/format-balance.test.ts` with the four rows of the card table in [contracts/month-display.md](./contracts/month-display.md). Observe the failures, then keep the sign. Rule: `data-model.md`, "Remaining amount"
- [X] T020 [US2] Use it in `apps/web/app/(app)/dashboard/page.tsx` and `apps/web/app/(app)/plan/page.tsx`, remove both copies of `formatKpi`, and show "Fehlbetrag" for a negative remaining amount (FR-006). Depends on T015, T019
- [X] T021 [US2] Add the rule for the label on the red card to `apps/web/app/globals.css` (`--color-danger-fg`, research R3) without a new style finding (FR-011)
- [X] T022 [P] [US2] Use the stored direction in the amount history and the single-month amounts in `apps/web/app/(app)/commitments/[id]/page.tsx` (FR-007, research R4). Rule: `data-model.md`, "Direction"
- [X] T023 [US2] Run T018 at both sizes, add an accessibility scan of the red card and of the history of an income, and run both `apps/web/tests/e2e/feature-005-*.spec.ts` unchanged

### Pull request 2

- [X] T024 [US2] Run every command of [quickstart.md](./quickstart.md) step 4 that exists already and compare it with T003: no test that passed before fails (SC-007), and nothing in `packages/core` or the stored figures has changed (FR-008). Record it in `specs/006-repair-main/verification.md`
- [X] T025 [US2] Try the steps of [quickstart.md](./quickstart.md) step 5 for User Stories 1 and 2 in the running app. Ask the owner to check the loading message with a screen reader, and record what was checked and by whom (SC-002)
- [X] T026 [US2] With the owner's go-ahead: publish `006-selected-month` and open pull request 2, with articles, the output of T010 and T018, and the request for a human review. Then wait until the owner has merged it

**Checkpoint**: The figures of all three pages can be trusted.

---

## Phase 5: User Story 3 - The commitment list tells me what I need to know (Priority: P2)

**Goal**: Deadline and complete description in the list, title on the dashboard.

**Independent Test**: Create a commitment with a deadline and a description, and find both in the list at a computer's width.

- [X] T027 [US3] Create branch `006-commitment-list` from the updated `main`
- [X] T028 [US3] _(test first)_ Write `apps/web/tests/e2e/feature-006-commitment-list.spec.ts` at a computer's width: a description of 2,000 characters and one with a very long word are completely visible, and amount and "Bearbeiten" stay inside the list; a deadline far away is shown; a row with neither looks as before. Record the failures, together with the 10 failing runs that exist already for the deadline (`us7-contracts.spec.ts`) and the title (`us1-register-confirm.spec.ts`, `us2-resend.spec.ts`, `us4-confirmed-sign-in.spec.ts`). Commit the test alone
- [X] T029 [US3] Add `.cl-detail` to `apps/web/app/globals.css` (research R5) and show deadline and description in `apps/web/app/(app)/commitments/page.tsx` with the existing texts, the date in UTC (FR-009). Rules: `data-model.md`, "Notice deadline" and "Description". Update `PROMOTE.md` in the same commit if its record of `.cl-*` becomes outdated
- [X] T030 [P] [US3] Add the title "Übersicht" to `apps/web/app/(app)/dashboard/page.tsx` in the style of the commitment list (FR-010)
- [X] T031 [US3] Run T028 with an accessibility scan of the new lines, and the four files named in T028. Every run that still fails there may only fail because of contrast or the phone layout. No scan reports a new kind of finding (FR-011). Then repeat T024 for this branch
- [X] T032 [US3] With the owner's go-ahead: publish `006-commitment-list` and open pull request 3. Then wait until the owner has merged it

**Checkpoint**: SC-003 is met.

---

## Phase 6: User Story 4 - A red check means something (Priority: P2)

**Goal**: Each check reports for itself, and every remaining failure is on a list with its cause.

**Independent Test**: Run all checks on the finished branch and compare the failures with the list.

- [X] T033 [US4] Create branch `006-checks` from the updated `main`

### Tests that look for old screens

- [X] T034 [P] [US4] Adapt `apps/web/tests/e2e/us2-capture.spec.ts`, `us7-contracts.spec.ts`, `us8-amount-history.spec.ts` and `us9-data-rights.spec.ts` as examined in research R10. For each changed line, record in `specs/006-repair-main/verification.md` what it checked before and what it checks now (FR-017)
- [X] T035 [P] [US4] Let `apps/web/tests/e2e/us6-transfers.spec.ts` and `feature-003-commitments.spec.ts` wait until an account or category is saved before they continue (research R10)

### Code check and packages

- [X] T036 [P] [US4] Add a test to `packages/api/tests/data-rights-delete.test.ts`: after the permitted number of wrong passwords, the next one is refused with `RATE_LIMITED`, and the account still exists. It passes before and after T037, which proves that the behaviour stays the same
- [X] T037 [US4] Correct the declared type in `packages/api/src/middleware/rate-limit.ts` (research R6). ESLint reports 0 findings without a rule being switched off (FR-014)
- [X] T038 [US4] Update the four packages in `pnpm-workspace.yaml` and `pnpm-lock.yaml` with the versions from research R7, and correct the comments there. Check again that each version is at least seven days old and that no new vulnerability has become known. No other package is updated (FR-013). The scan reports 0 at the unchanged threshold (FR-012, SC-004)
- [X] T039 [US4] Build the app before and after T038 and compare the list of files that the service worker stores. Start the app and open it once

### Separate checks

- [X] T040 [P] [US4] Add the script `lint:code` to `package.json`, and let `pnpm lint` call it and the style check. Describe both in `README.md`
- [X] T041 [US4] Replace the job "Type check, lint, format" in `.github/workflows/ci.yml` with the five jobs from [contracts/checks.md](./contracts/checks.md) (FR-016). No check, threshold or other job changes

### Pull request 4

- [X] T042 [US4] Run every command of [quickstart.md](./quickstart.md) step 4 and compare it with T003. Code check and formatting report 0 (SC-005). At most 41 end-to-end runs fail (SC-006). Examine the cause of each one. A failure with another cause is reported to the owner, not added to the list
- [X] T043 [US4] Break one thing at a time locally (a type, a code rule, the formatting of a file), see only the matching command fail, and undo it. Record it in `specs/006-repair-main/verification.md`
- [X] T044 [US4] Write `docs/known-e2e-failures.md` with test, size, cause and the specification that solves it (FR-018), and link it in `README.md`
- [X] T045 [US4] With the owner's go-ahead: publish `006-checks` and open pull request 4 with the request for a human review, because it touches the limit for passwords. Compare the results on GitHub with the contract and the list, and correct the list if they differ
  *Result:* pull request 4 was opened and merged. Its GitHub run matched `docs/known-e2e-failures.md` exactly: 41 failed runs, 253 passed, 4 skipped. The list needed no correction. Ticked on the branch of feature 004.

**Checkpoint**: Only the style check and the end-to-end check are red, and every reason is written down.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T046 Shorten FR-009 in `specs/004-adopt-design-system-release/spec.md` by what T041 already does, and update its number of style findings, which rose from 68 to 78 with the formatting (see `specs/006-repair-main/verification.md`). That draft is not committed yet and stays uncommitted
- [X] T047 Tell the owner what is left to decide: the worktree `claude/cranky-colden-07ba29` and the update requests that have become unnecessary
- [X] T048 Set the status in `specs/006-repair-main/spec.md` to implemented and mark all finished tasks, as the last commit of pull request 4

---

## Dependencies & Execution Order

- **Setup** → **Formatting** → **US1** → **US2** → **US3** → **US4** → **Polish**
- US2 follows US1, because both change the dashboard and the plan. They share pull request 2.
- US3 is independent in content, but changes the dashboard too and therefore follows.
- US4 comes last, because the list of failures is complete only after everything else.
- T048 belongs to pull request 4 and is done before the owner merges it.

## Parallel Opportunities

- US1: T013 next to T012
- US2: T019 and T022
- US3: T030 next to T029
- US4: T034, T035, T036 and T040

The end-to-end tests run one after another with one database, so they are never run in parallel.

## Implementation Strategy

**MVP**: pull request 2. From then on, the figures can be trusted. Pull request 1 only prepares it.

The owner can stop after every pull request, and `main` is better than before each time.
