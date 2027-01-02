---
description: "Task list for 014-budget-and-standing-orders"
---

# Tasks: Budget, transfers between own accounts and standing orders

**Status**: Approved on 2027-01-02

**Input**: [spec.md](./spec.md) and [plan.md](./plan.md) (both approved on 2027-01-02), [research.md](./research.md) (R1 to R10), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md), images in [preview/](./preview/)

**Tests**: MANDATORY. Written first in `packages/core`, for migrations and for the separation of households (Article III, FR-030).

**Organization**: One phase per pull request, each in a new thread after the merge of the one before. The story labels show which user story a task serves.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Owner]**: only the owner can do this
- **_(test first)_**: must be seen to fail for the intended reason before the code is written. A missing module or a type error is not the intended reason

## Rules for all phases

**Start**

- Nothing starts before the privacy fixes (013) and the repair of the unstable tests are in `main`.
- All pull requests go into `feature/014-budget-and-standing-orders`, never directly into `main`. Only the owner merges.
- Read `AGENTS.md`, this file, the plan and "Handover" in `verification.md` first.

**While working**

- The database `finance` is never used. Files, commits, images and logs contain made-up data only, because the repository is public.
- Database changes may only add. An applied migration is never edited.
- Tests with old names or without a payment method are adapted. None is removed, skipped or weakened, except those of the old page "Überweisungen" (T048).
- Every new table gets its policy and its leak test in the same commit (FR-029).
- New data is added to the export and its test in the phase that creates it (FR-028).

**End**

- Accessibility scan, keyboard check and images of changed pages on phone and computer for the owner. A screen-reader check is handed to the owner with exact steps (FR-031).
- `pnpm verify` once, results in `verification.md`, finished tasks ticked, "Handover" updated.

## Phase 1: Documents and new names, pull request 1

**Goal**: "Verpflichtungen" is called "Budget" everywhere. Nothing else changes.

- [ ] T001 Create the branch `feature/014-budget-and-standing-orders` from `main` and add `specs/014-budget-and-standing-orders/`
- [ ] T002 Compare the plan with the code after the two features before it, above all `apps/web/sw.ts` and the offline tests. Record differences in `verification.md`. **Stop and ask the owner if a decision of the plan no longer holds**
- [ ] T003 [US7] _(test first)_ Change the expected names in `apps/web/tests/` and `packages/ui/tests/`, with the same checks as before
- [ ] T004 [US7] Change the texts in `apps/web/messages/de.json` and `apps/web/lib/pages.ts` to "Budget" and "Budgeteintrag". Addresses stay (FR-004, R8)
- [ ] T005 [US7] Search all texts, labels for screen readers and error messages for the old name

## Phase 2: Altersvorsorge, pull request 2

**Goal**: A third kind of expense with its own total.

- [ ] T006 [US5] _(test first)_ Record the totals of a made-up household with every kind of entry, for all viewable months and both views, as a fixture in `packages/db/tests/migrations/`. Every later migration is compared with it (FR-025, SC-004)
- [ ] T007 [US5] _(test first)_ Migration test, then the column `is_pension` in `packages/db/src/schema/commitments.ts` with its migration
- [ ] T008 [US5] _(test first)_ Separate total in `packages/core/src/dashboard/aggregate.ts` and the twelve-month sum in `outlook.ts`. "Verfügbar" includes it; expenses and reserves do not (FR-006)
- [ ] T009 [US5] _(test first)_ Kind `pension` in `packages/api/src/routers/commitments.ts`, the new totals in `dashboard.ts`, and the export (FR-005)
- [ ] T010 [P] [US5] Third fill in `packages/ui/src/ShareBar.tsx` and fifth amount in `Summary.tsx`, with tests and an entry in `PROMOTE.md`
- [ ] T011 [US5] Kind in the form and the filter of the budget, row in the monthly plan, card on the overview. Without such entries, the overview looks as before
- [ ] T012 [US5] End-to-end test: create an entry of this kind, find it in the summary, the monthly plan and the card
- [ ] T013 [Owner] [US5] Review the change of the calculation

## Phase 3: People and owners, pull request 3

**Goal**: Every account can say whose it is.

- [ ] T014 [US3] _(test first)_ Migration test and leak test, then the table `people` and the columns `person_id` and `is_shared` of `accounts`
- [ ] T015 [US3] _(test first)_ `packages/api/src/routers/people.ts`. A name cannot be used twice, a person with an account cannot be deleted (FR-001, FR-003)
- [ ] T016 [US3] _(test first)_ Owner in `accounts.ts`: required for new accounts, optional for existing ones (FR-002)
- [ ] T017 [US3] _(test first)_ People and owners in the export and in the deletion of the household
- [ ] T018 [US3] People and owners on the page "Konten" as in `preview/`, and the owner wherever an account can be created in passing
- [ ] T019 [US3] End-to-end test: add two people, assign accounts, rename a person, try to delete one who owns an account
- [ ] T020 [Owner] [US3] Review the policies of the new table

## Phase 4: Payment method and Umbuchungen, pull request 4

**Goal**: All standing orders that the user enters are in the database.

- [ ] T021 [US1] _(test first)_ Migration test, then the column `payment_method`
- [ ] T022 [US1] _(test first)_ Payment method in `commitments.ts`: required for a new recurring expense, not when editing an old one, emptied for income and one-off entries (FR-007, R10). Adapt the test helpers that create entries
- [ ] T023 [US1] Payment method in the form without a preselected value, as a detail in the list, and a filter "Zahlungsart fehlt" with its own address (FR-021)
- [ ] T024 [US4] _(test first)_ Migration test and leak tests, then the tables `transfers` and `transfer_amounts`
- [ ] T025 [US4] _(test first)_ Umbuchungen and their amounts in `packages/api/src/routers/transfers.ts`. The old query `transfers.month` stays until phase 6 (FR-009, FR-010)
- [ ] T026 [US4] _(test first)_ Umbuchungen block the deletion of their accounts, and are part of the export and the deletion of the household
- [ ] T027 [US4] Forms under `apps/web/app/(app)/transfers/new` and `[id]`, and a plain list on the old page
- [ ] T028 [US4] End-to-end test: create an Umbuchung, change its amount from a month on, delete it. The overview and the monthly plan stay the same (FR-011)
- [ ] T029 [Owner] [US4] Review the policies of the new tables

## Phase 5: Shares and contributions, pull request 5

**Goal**: The app knows what each person has to transfer to a shared account.

- [ ] T030 [US2] _(test first)_ `packages/core/src/money/allocate-by-weights.ts`: parts always add up, the same input gives the same result (R2)
- [ ] T031 [US2] Move the rule for the amount of a period from `aggregate.ts` into `packages/core/src/projection/period-charge.ts`. All existing tests pass unchanged (R4)
- [ ] T032 [US2] _(test first)_ `packages/core/src/contributions/`: the four examples and the one-off amounts of `contracts/calculation.md`, personal costs, no shares, a bearer without a part, and constant contributions over 24 months (FR-014 to FR-016, FR-022, FR-032, SC-002, SC-003)
- [ ] T033 [US2] _(test first)_ Migration test and leak tests, then the tables `share_plans` and `share_parts` and the column `borne_by_person_id`
- [ ] T034 [US2] _(test first)_ `packages/api/src/routers/shares.ts`: 100 %, equal parts, valid from a month on, paying account belongs to the person (FR-012, FR-013)
- [ ] T035 [US2] _(test first)_ The rules "when something changes" of `data-model.md` in `accounts.ts`, `people.ts` and `commitments.ts`, and shares and bearers in the export and the deletion
- [ ] T036 [US2] Dialog for shares on the page "Konten" as in `preview/`. Equal parts are suggested
- [ ] T037 [US2] "Kosten trägt" in the form of a budget entry, visible only for an expense on a shared account
- [ ] T038 [US2] End-to-end test: set shares, change them from a month on, enter a cost that one person bears
- [ ] T039 [Owner] [US2] Review the calculation and the policies of the new tables

## Phase 6: Page "Daueraufträge", pull request 6

**Goal**: The user sees what to change at the bank. Existing data is converted.

- [ ] T040 [US1] _(test first)_ `packages/core/src/standing-orders/`: orders of a month, next due month, changes, one-off amounts, averages and fixed order, as in `contracts/calculation.md` (FR-018 to FR-020, FR-023, FR-024)
- [ ] T041 [US1] Write the expected changes of all viewable months for the test household by hand into a fixture, before the code can calculate them, and compare (SC-001)
- [ ] T042 [US1] _(test first)_ `standingOrders.month` in `packages/api/src/routers/standing-orders.ts`
- [ ] T043 [US1] [US2] Page "Daueraufträge" as in `preview/`: changes first, groups, calculation of each contribution, notes about missing data (FR-017, FR-021)
- [ ] T044 [US7] Name "Daueraufträge" in the navigation and all texts (FR-004)
- [ ] T045 [US6] _(test first)_ Conversion of entries with a target account (FR-026, R6): the cases of `data-model.md`, a long description, equal totals, and an error instead of silence for a role without the needed right
- [ ] T046 [US6] Remove target account and share from the form, the API and the export, and raise `schemaVersion` to 2 (FR-008)
- [ ] T047 [US1] _(test first)_ Read the page offline: `apps/web/sw.ts` with a new cache name (R9). Saving offline is still refused with an explanation
- [ ] T048 [US1] Remove the old page, `transfers.month` and `packages/core/src/transfers/` with their tests. First check that each rule they test is covered by a new test or no longer exists, and list this in `verification.md`
- [ ] T049 [US1] End-to-end tests: the household of `quickstart.md`, step 3, on phone and computer, and the page offline
- [ ] T050 [US6] Run the previous version with the changed database (`quickstart.md`, step 4) and record the result (FR-027)
- [ ] T051 [Owner] [US1] Review calculation and conversion, and do the screen-reader check of the page, the shares dialog and both forms
- [ ] T052 [Owner] [US1] Say whether you see within 10 seconds what to change (SC-005)

## Phase 7: Into `main` and online

- [ ] T053 Bring changes from `main` into the feature branch, go through `quickstart.md` completely, run `pnpm verify`, open the last pull request into `main`
- [ ] T054 Add "Remove the unused columns `transfer_account_id` and `share_percent`" to `docs/future-features.md`, with the note that entries saved by a previous version must be converted first
- [ ] T055 [Owner] Merge. Nothing goes online by this
- [ ] T056 [Owner] [US6] Note the totals of two months, run `pnpm backup:now`, then start the release
- [ ] T057 [Owner] [US6] Compare the two months. Then add people, owners, shares and payment methods
- [ ] T058 Set the status of the specification to implemented, in a small pull request into `main`

## Order

Phase 1 → 2 → 3 → 4 → 5 → 6 → 7. Phase 2 needs nothing from the phases after it. Phases 3 to 6 build
on each other: contributions need owners and Umbuchungen, and the page needs all of them.

Useful on their own are phase 2 and phase 6. Nothing between them is released alone.
