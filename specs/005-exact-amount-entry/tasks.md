---
description: "Task list for 005-exact-amount-entry"
---

# Tasks: Store Typed Amounts Exactly as Meant

**Input**: Design documents from `/specs/005-exact-amount-entry/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: MANDATORY. This is a reported defect and code in `packages/core`. Article III requires the failing test first, FR-017 and FR-018 repeat it. Article IX forbids weakening any existing test.

**Organization**: Grouped by user story. Each story ends in its own pull request.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **_(test first)_**: MUST be observed to fail for the intended reason before the implementation starts. A missing module, a missing element or a type error is not the intended reason.

## Path Conventions

Monorepo layout from [plan.md](./plan.md#project-structure): `packages/core`, `packages/api`, `packages/ui`, `apps/web`.

Results that a person must be able to check later (baseline, failing runs, manual passes) are recorded in `specs/005-exact-amount-entry/verification.md`. No personal data and no real amounts go into it.

---

## Phase 1: Setup

**Purpose**: A safe place to work and a known starting point.

- [x] T001 Create branch `005-exact-amount-entry` from `main` and commit only `specs/005-exact-amount-entry/`. Leave `specs/004-adopt-design-system-release/` and the two deleted files in `docs/` out of the commit
- [x] T002 Start Docker and the services in `docker-compose.yml`, then create a separate local database `finance_005` with the role rights from `packages/db/scripts/init-roles.sql` and migrate it. Set `DATABASE_URL` and `DATABASE_URL_OWNER` to it for every test run and for the app under test. The normal `finance` database MUST NOT be touched, because `pnpm test:integration`, `pnpm test:isolation` and `pnpm db:reset` empty the database they run against
- [x] T003 Record the baseline in `specs/005-exact-amount-entry/verification.md`: commit, result of every command in [quickstart.md](./quickstart.md) step 3, the name of every failing test, and the accessibility violations reported for `/commitments/new` and `/commitments/[id]`

**Checkpoint**: It is known which checks fail before the first change.

---

## Phase 2: Foundational

No separate phase. `AmountField` and the reading rule are needed by both stories, but Story 1 delivers them completely, and Story 2 starts after it.

---

## Phase 3: User Story 1 - The amount I type is the amount that is stored (Priority: P1) 🎯 MVP

**Goal**: All three forms store exactly the amount meant, or refuse it with a reason at the field.

**Independent Test**: Enter every example from [contracts/amount-text.md](./contracts/amount-text.md) into each of the three forms and compare the stored amount or the message.

### Reproduce the defect (first commit, tests only)

- [x] T004 [US1] _(test first)_ Write `apps/web/tests/e2e/feature-005-amount-entry.spec.ts` with one test per row of the background table in [spec.md](./spec.md) that is wrong today, spread over the three forms, each form at least once. Use the labels that exist today and open the screens by address, not through the navigation. Compare the stored amount in `/commitments` or on the detail page, not only that an entry exists (FR-017, FR-018)
- [x] T005 [US1] Run T004 and record in `specs/005-exact-amount-entry/verification.md` that each test fails because of the wrong amount, for example `3,00 €` instead of `3.000,00 €`. Commit the tests alone as the first commit of the fix

### Reading rule

- [x] T006 [US1] _(test first)_ Create `packages/core/src/money/amount-text.ts` with the signatures from the contract, where every text is refused as `unreadable` and `nextAmountText` returns the entered text, and export it in `packages/core/src/money/index.ts`. Write `packages/core/tests/money/amount-text.test.ts`: every row of the three tables in [contracts/amount-text.md](./contracts/amount-text.md); both limits and one cent above; non-breaking and narrow spaces; deletion, insertion in the middle and replacing a selection; `readAmountText(amountText(x)) = x`; at least 1,000 amounts across the range, read as the app displays them without a sign and typed key by key without separators (SC-003). Observe assertion failures and record them in `verification.md`
- [x] T007 [US1] Implement `readAmountText`, `nextAmountText`, `amountText` and the upper limit in `packages/core/src/money/amount-text.ts` until T006 passes: digits and `bigint` only, no `parseFloat`, no `Number` on the way from text to cents, no rounding or cutting (Article II, FR-007, FR-008, research R1–R3). Coverage of the file at least 90% lines and branches

### Server limit

- [x] T008 [P] [US1] _(test first)_ Add tests to `packages/api/tests/primitives.test.ts` (limit accepted, one cent more refused, existing `moneySchema` test untouched) and to `packages/api/tests/amounts.test.ts` (`commitments.create`, `amounts.add`, `amounts.update` and `overrides.set` refuse one cent above the limit with `VALIDATION_FAILED` and store nothing). Observe that the too large amounts are accepted today
- [x] T009 [US1] Add `chargeAmountSchema` to `packages/api/src/schemas/primitives.ts` using the limit from `@finance/core`, and use it for input in `packages/api/src/routers/amounts.ts`, `packages/api/src/routers/overrides.ts` and `packages/api/src/routers/commitments.ts` (research R5). Rules: `data-model.md` `commitment_amounts.amount_minor`, `data-model.md` `commitment_amounts.currency`, `data-model.md` `amount_overrides.amount_minor`. `data-model.md` `commitment_amounts.workspace_id` stays under the existing session handling. If `pnpm openapi:check` reports a difference, commit the regenerated `packages/api/openapi/openapi.json`, never a hand edit

### Field

- [x] T010 [P] [US1] Add `num` to the class list in `packages/ui/tests/design-system-contract.test.ts` (17 becomes 18) and in `scripts/verify-design-system.mjs`
- [x] T011 [P] [US1] Create `packages/ui/src/AmountField.tsx` in the style of `DatePicker.tsx`: label, text input with decimal keypad and class `num`, message connected to the input and announced, `aria-invalid` (FR-011), cursor kept in place when the shown text differs from the entered text (research R4). It receives the function that decides the next text from the caller and contains no reading rule and no German text. Export it in `packages/ui/src/index.ts` and write `packages/ui/tests/amount-field.test.tsx`
- [x] T012 [P] [US1] Add the five messages from [contracts/amount-text.md](./contracts/amount-text.md#messages) to `apps/web/messages/de.json`, word for word (FR-010)
- [x] T013 [US1] Create `apps/web/lib/use-amount-field.ts`: holds the text, applies `nextAmountText`, reads the amount on saving, returns the wire format with `EUR`, the same for every form (FR-001) or sets the message for the reason and moves the focus to the field, and clears the message when the text changes (research R9). It writes nothing to logs (Article VIII). Depends on T007, T011, T012

### Forms

- [x] T014 [US1] Use the field in `apps/web/app/(app)/commitments/new/page.tsx` and remove the old calculation. A refused amount sends nothing and keeps all other entries (FR-009)
- [x] T015 [US1] Use the field in both amount forms of `apps/web/app/(app)/commitments/[id]/page.tsx` and remove both old calculations. The buttons are no longer disabled for an empty amount; the add button stays disabled without a date. Show `common.offlineReadOnly` for `OFFLINE_READ_ONLY` in both forms ([contracts/procedures.md](./contracts/procedures.md))

### Proof

- [x] T016 [US1] Extend `apps/web/tests/e2e/feature-005-amount-entry.spec.ts`: every example of FR-002 to FR-006 in each of the three forms, with key presses where the specification says typed and all at once where it says pasted (research R3); the field's text before saving equals the stored amount (SC-002); a second amount for the same month replaces the first (FR-016); for refusals the message, its connection to the field, the focus and that nothing was stored; a point typed in the middle of `1250` keeps the cursor behind the comma; scenario 1 also on the dashboard and in the monthly plan. T004 passes unchanged
- [x] T017 [US1] Update `PROMOTE.md` in the same commit as T015: `AmountField` with 3 uses (`commitments/new` 1, `commitments/[id]` 2) marked as due for review like the others, and 18 consumed classes including `.num`
- [x] T018 [US1] Run [quickstart.md](./quickstart.md) step 3 completely and compare it with T003 in `specs/005-exact-amount-entry/verification.md`. Every new test passes, no test that passed before fails, and neither changed screen has a new serious or critical accessibility violation (SC-005)
- [x] T019 [US1] Open the pull request for Story 1, after the owner has agreed to push it, from branch `005-exact-amount-entry`. Its description names Articles II, III, IV, V, VI and VIII, contains the failing runs from `verification.md`, says that `main` was red before, and asks for the owner's review of the calculation

**Checkpoint**: No form can store an amount that differs from what the field shows. Story 1 is useful without Story 2.

---

## Phase 4: User Story 2 - I can edit a stored amount by hand (Priority: P2)

**Goal**: Every stored amount of a commitment can be edited in place, including the only one and past ones.

**Independent Test**: Create a commitment with a single amount, edit it, and check the months it applies to.

### Tests for the existing procedure

- [x] T020 [P] [US2] Add the tests that feature 001 (T134) left out to `packages/api/tests/amounts.test.ts`: every row of the `amounts.update` table in [contracts/procedures.md](./contracts/procedures.md), including another workspace's amount (`data-model.md` `commitment_amounts.workspace_id`), an unchanged date (`data-model.md` `commitment_amounts.effective_from`) and unchanged other entries (FR-012 to FR-014). The procedure exists, so these tests should pass at once. If one fails, that is a defect: stop and report it before changing the procedure

### Dialog

- [x] T021 [US2] _(test first)_ Write `apps/web/tests/e2e/feature-005-edit-amount.spec.ts`: acceptance scenarios 1 to 5 of Story 2, checked on the dashboard for the affected and for the unaffected months; an override for a month stays; Escape and cancel change nothing and return the focus to the edit button; every example of FR-002 to FR-006 in the dialog (SC-001); a scan of the dialog. Observe that it fails because there is no way to edit
- [x] T022 [P] [US2] Add an optional region to `expectNoSeriousA11yViolations` in `apps/web/tests/support/a11y.ts`, so that the dialog can be scanned alone. All existing calls keep scanning the whole page, and no rule can be switched off
- [x] T023 [P] [US2] Add the labels for the edit button, the dialog title and the date to `apps/web/messages/de.json`. The button's accessible name contains the date, so that several edit buttons can be told apart. Use `common.save` and `common.cancel`
- [x] T024 [US2] Create `apps/web/app/(app)/commitments/[id]/edit-amount-dialog.tsx` with the existing `Modal`, the date from which the amount applies (FR-015), an `AmountField` prefilled through `amountText`, save and cancel. Saving calls `amounts.update` with the amount only, so that `data-model.md` `commitment_amounts.effective_from` stays. Errors appear in the dialog, including `OFFLINE_READ_ONLY`. The content exists only while the dialog is open, so that the page has no second hidden amount field
- [x] T025 [US2] Add the edit button to every entry of the amount history in `apps/web/app/(app)/commitments/[id]/page.tsx`, open the dialog from it and reload the amounts after saving. T021 passes

### Proof

- [x] T026 [US2] Update `PROMOTE.md` in the same commit as T025: `AmountField` 4 uses, `Modal` 5 uses
- [x] T027 [US2] Run [quickstart.md](./quickstart.md) step 3 completely and compare it with T018 in `specs/005-exact-amount-entry/verification.md`
- [x] T028 [US2] Open the pull request for Story 2, after the owner has agreed to push it, with the same content as in T019

### Corrections found while building (approved by the owner on 2026-12-17)

T021 and T027 showed three problems that the plan did not foresee. The findings are in [verification.md](./verification.md). The plan and, for
T034, the "Out of scope" section of the specification were corrected first.

- [x] T032 [US2] _(test first)_ Return the amounts of `commitments.get` sorted by the date from which they apply, oldest first, and the single-month amounts sorted by month, in `packages/api/src/routers/commitments.ts`. First add tests to `packages/api/tests/amounts.test.ts` that edit the earlier amount and replace an earlier single-month amount, and then check the order
- [x] T033 [US2] Make the close button in `packages/ui/src/Modal.tsx` at least `--touch-min` (44 pixels) wide. This also changes the four dialogs for accounts and categories. The failing test exists in `apps/web/tests/e2e/feature-005-edit-amount.spec.ts`
- [x] T034 [US2] _(test first)_ Let the rows of the amount history in `apps/web/app/(app)/commitments/[id]/page.tsx` wrap when there is no room, so that both buttons can be seen and tapped on a phone. The test checks at both sizes that the buttons lie inside the visible part of the list. Nothing else of the phone layout changes

After them, T027 is repeated completely.

**Checkpoint**: A single wrong amount can be put right without deleting the commitment.

---

## Phase 5: Polish & Cross-Cutting

- [ ] T029 **Owner**: go through [quickstart.md](./quickstart.md) step 4 on a phone and on a computer, including the time for SC-004. Record the result in `specs/005-exact-amount-entry/verification.md`. **Skipped by the owner on 2026-12-17**, so this task stays open. Suggested time to catch up on it: with the specification for the phone layout
- [x] T030 **Owner**: go through the edit dialog and one refused amount with a screen reader and with the keyboard only (Article IV). Record the result in `specs/005-exact-amount-entry/verification.md`
- [x] T031 Set the status in `specs/005-exact-amount-entry/spec.md` to implemented and tick the finished tasks in `specs/005-exact-amount-entry/tasks.md`

T030 belongs to the pull request of Story 2 and has to be done before it is merged.

---

## Dependencies & Execution Order

```text
Setup            T001 → T002 → T003
Story 1          T004 → T005 → T006 → T007 ─┬─ T008 → T009
                                            ├─ T010, T011, T012 → T013 → T014, T015 → T016
                                            └─ T017 with T015
                 all of them → T018 → T019
Story 2          T019 → T020, T021, T022, T023 → T024 → T025 → T026 → T027 → T028
Polish           T029, T030 → T031
```

- **Story 2 needs Story 1**, because the dialog uses `AmountField` and the reading rule. It can be written on top of the first branch while the first pull request is in review.
- **T004 and T005 come before any change to application code.**
- T014 and T015 change different files, but both use T013.

## Parallel Opportunities

- **Story 1**, after T007: T008, T010, T011 and T012 touch different files.
- **Story 2**, at the start: T020, T022 and T023 touch different files.

```text
Example Story 1:  T008 API tests · T010 class contract · T011 AmountField · T012 messages
Example Story 2:  T020 API tests · T022 scan helper · T023 labels
```

## Implementation Strategy

1. **MVP**: Phase 1 and Story 1. It stops wrong amounts from being stored.
2. **Second delivery**: Story 2, which makes amounts editable.
3. Stop after each pull request. The owner reviews and merges.

If a task shows that the plan is wrong, work stops, and plan and tasks are corrected before it continues.
