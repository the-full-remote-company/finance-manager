---
description: "Task list for 007-phone-layout"
---

# Tasks: Phone Layout

**Status**: Approved on 2026-12-19. Addition of 2026-12-21 approved on 2026-12-21 (T058, T059).

**Input**: Design documents from `/specs/007-phone-layout/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: MANDATORY. FR-027 requires every layout test to fail first for the right reason. Article IX and FR-028 forbid weakening any existing test.

**Organization**: Grouped by user story, delivered in three pull requests. User Story 2 comes first although User Story 1 has the same priority, because every page needs the width that the navigation takes today.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **_(test first)_**: MUST be observed to fail for the intended reason before the implementation starts. A missing module or a type error is not the intended reason. The reason is recorded in `verification.md`.

## Path Conventions

Monorepo layout from [plan.md](./plan.md#project-structure). Results that a person must be able to check later go into `specs/007-phone-layout/verification.md`, without personal data and real amounts.

## Rules for all phases

- Each pull request is developed and managed in a session of its own that starts with a clean context (owner, 2026-12-19). It ends when its pull request is merged. Everything the next session needs to know stands in this folder: open points and findings go into `verification.md`, under "Handover".
- Every branch starts from `main` after the previous pull request is merged. The first one starts from `007-phone-layout`, which holds the approved documents. The app may give a branch another name than these tasks do.
- The two deleted files in `docs/` stay out of every commit. The owner's database `finance` and the server on port 3000 are not touched.
- No style rule of this feature applies from `64rem` on ([contracts/layout.md](./contracts/layout.md)).
- A problem outside the spec is reported to the owner, not fixed in passing.
- Publishing a branch and opening a pull request happens only with the owner's go-ahead. Only the owner merges.

---

## Phase 1: Setup

**Purpose**: A known starting point, and images of `main` before the first change.

- [X] T001 Create branch `007-phone-layout` from `main` and commit only `specs/007-phone-layout/`
- [X] T002 Create `specs/007-phone-layout/screens/screens.config.ts` and `screens.spec.ts` after the pattern of feature 004: all 12 pages at 390, 768, 1024 and 1280 pixels, data through the API with made-up names, the time of loading masked, one mode that takes the images and one that compares them (research R13). Add `specs/007-phone-layout/screens/out` to `.gitignore`
- [X] T003 Build `main` in its current state, take the 48 images as `before` ([quickstart.md](./quickstart.md) step 1), and run the comparison once without any change. It MUST find no difference, otherwise it proves nothing later
- [X] T004 Record the baseline in `specs/007-phone-layout/verification.md`: commit, result of `pnpm verify` part by part, and the name of every failing end-to-end run. Expected are exactly the 11 of `docs/known-e2e-failures.md`

**Checkpoint**: It is known what fails today, and the computer layout can be compared.

---

## Phase 2: Foundational

**Purpose**: The means of checking that all stories share.

- [X] T005 Create `apps/web/tests/support/layout.ts` with the six checks at the end of [contracts/layout.md](./contracts/layout.md), each with a message that names the element, a seventh that compares the visible texts of a page at 390 and 1280 pixels and names what is missing on the phone (FR-007; the letter icon, column titles and "Bearbeiten" are exempt), and `openMenu(page)` from [contracts/navigation.md](./contracts/navigation.md), which does nothing when the side navigation is visible
- [X] T006 Add to `apps/web/tests/support/months.ts` a workspace for layout tests: names with 30 and with 200 letters, one of them a single word, for commitments, categories and accounts; amounts up to seven digits before the comma; a near deadline, a long description, a share, a reserve and a shortfall
- [X] T007 _(test first)_ Create `apps/web/tests/e2e/feature-007-layout.spec.ts`, which runs the checks of T005 with the data of T006 at 320, 360, 390 and 768 pixels on a list of pages. Run it once for all 12 pages on the unchanged app and record which check fails where. Commit it only with the pages that pass already (sign-in, registration, confirmation). Each later phase adds the pages it repairs, so no known failure is added to `main`

**Checkpoint**: The checks find today's faults by name.

---

## Phase 3: User Story 2 - I get to every page with my thumb (Priority: P1), pull request 1

**Goal**: Full width for every page, a menu at the top left, and the name of the open page always in view.

**Independent Test**: Go from every page to every other page on a phone, by touch, by keyboard and with a screen reader.

### Tests

- [X] T008 [US2] _(test first)_ Write `apps/web/tests/e2e/feature-007-navigation.spec.ts` according to [contracts/navigation.md](./contracts/navigation.md), at 320, 390, 768 and 844 × 390 pixels: content has the full width; every row of the table "Menu"; all seven pages and "Abmelden"; the marked page; the name in the top bar at the top and after scrolling (SC-006); a focused element is not covered; the way back from a new and an opened commitment; no space for "Zum Inhalt springen" without focus; targets of at least 44 pixels; an accessibility scan with the menu closed and open. At 1280 pixels: no menu button, and the side navigation as before
- [X] T009 [P] [US2] _(test first)_ Write `apps/web/tests/unit/pages.test.ts` for `apps/web/lib/pages.ts`: every address of the table "Pages" in [data-model.md](./data-model.md) gives its name and its marked entry, also addresses with an ID

### Implementation

- [X] T010 [US2] Create `apps/web/lib/pages.ts` with the one list of pages until T009 passes (research R5), and let `apps/web/app/(app)/_components/app-nav.tsx` use it
- [X] T011 [US2] Move the user name and signing out from `apps/web/app/(app)/_components/app-topbar.tsx` to `apps/web/app/(app)/_components/account-actions.tsx` without changing what they do. Show them in the top bar from `64rem` on and at the end of the navigation below it
- [X] T012 [US2] Create `apps/web/app/(app)/_components/app-shell.tsx` with the state of the menu from [data-model.md](./data-model.md) (research R3, R4): `inert` content, Escape, focus back to the button, closing at `64rem`, page behind does not scroll. Use it in `apps/web/app/(app)/layout.tsx`
- [X] T013 [US2] Add the menu button and the name of the page to `apps/web/app/(app)/_components/app-topbar.tsx`, and the new texts to `apps/web/messages/de.json` (FR-009, FR-010, FR-025)
- [X] T014 [US2] Add the rules below `64rem` for shell, top bar, navigation, page titles and "Zum Inhalt springen" to `apps/web/app/globals.css`: full width, sticky bar, `scroll-padding-top`, 44 pixels for the app's own controls and `.seg` (FR-011, FR-016, FR-017, FR-023, research R10, R12)
- [X] T015 [P] [US2] Give `apps/web/app/(app)/plan/page.tsx` its `<h1>` from `plan.title`, for screen readers at every width (FR-016)
- [X] T016 [P] [US2] Add the way back to `apps/web/app/(app)/commitments/new/page.tsx` and `apps/web/app/(app)/commitments/[id]/page.tsx`, below `64rem` only (FR-015)
- [X] T017 [US2] Adapt the existing tests with `openMenu` as listed in [contracts/navigation.md](./contracts/navigation.md): `feature-003-shell`, `feature-003-plan`, `us3-offline`, `us4-confirmed-sign-in` in `apps/web/tests/e2e/`. Only that line is added (FR-028)
- [X] T018 [US2] Add the pages that now pass to the list in `apps/web/tests/e2e/feature-007-layout.spec.ts`

### Addition of 2026-12-21: a new commitment waits for its choices (FR-032)

- [X] T058 [US2] _(test first)_ Write `apps/web/tests/e2e/feature-007-new-commitment.spec.ts`, at phone and computer size: with accounts and categories held back, the button says "Wird geladen …", neither a press nor Enter sends anything, and what was typed stays; after loading, the commitment is saved with the account and category shown (SC-010); a failed load and a missing connection show their message; an accessibility scan while loading
- [X] T059 [US2] Let `apps/web/app/(app)/commitments/new/page.tsx` wait for its accounts and categories until T058 passes (research R14). Then run `us2-capture` "every field" 160 times under the load described in `verification.md`: 0 failures

### Closing pull request 1

- [X] T019 [US2] Update `PROMOTE.md` for the new classes of the shell, and run `pnpm verify`. No run that passed in T004 may fail. Remove from `docs/known-e2e-failures.md` what passes now
- [X] T020 [US2] Compare the images at 1024 and 1280 pixels with `before`: no difference (SC-009). Take the images at 390 and 768 pixels, and show the owner before and after (FR-031)
- [X] T021 [US2] Go through [quickstart.md](./quickstart.md) step 5 for the menu, by keyboard and with VoiceOver, and record the result in `verification.md` (FR-029). What an agent cannot do itself is named and handed to the owner
- [X] T022 [US2] With the owner's go-ahead: publish the branch and open pull request 1, with the articles it touches. Then wait until the owner has merged it

**Checkpoint**: Every page has the full width and says where the user is.

---

## Phase 4: User Story 1 - I read my month on the phone (Priority: P1) 🎯 MVP, pull request 2

**Goal**: Dashboard and plan show every name with its amount, and the month they belong to.

**Independent Test**: Open both pages at 320, 360, 390 and 430 pixels with long names and large amounts, and read every name and every amount.

### Tests

- [X] T023 [US1] Create branch `007-phone-months` from the updated `main`
- [X] T024 [US1] _(test first)_ Add dashboard and plan to the list in `apps/web/tests/e2e/feature-007-layout.spec.ts` and observe the failures
- [X] T025 [US1] _(test first)_ Write `apps/web/tests/e2e/feature-007-months.spec.ts`: remaining amount first, and all three figures visible at 390 × 844 without scrolling (SC-004, FR-018); an amount that does not fit stands below its name, on the right; the month is visible after scrolling on dashboard, plan and transfers, and may scroll away on a screen 400 pixels high (FR-012); a real tap on an arrow changes the month and keeps the scroll position. Use `tap`, not `click` (research R10)
- [X] T026 [P] [US1] _(test first)_ Write `packages/ui/tests/name.test.tsx` for what `Name` gives before any measuring: plain text, complete, no button
- [X] T027 [US1] _(test first)_ Write `apps/web/tests/e2e/feature-007-names.spec.ts` for `Name` ([contracts/layout.md](./contracts/layout.md)): a name that fits is no button; a shortened one opens and closes by tap and by keyboard and is announced; after a change of width it is plain text again; at 1280 pixels it is never a button

### Implementation

- [X] T028 [US1] Create `packages/ui/src/Name.tsx`, export it in `packages/ui/src/index.ts`, and add its style to `apps/web/app/globals.css` (FR-003, research R9)
- [X] T029 [US1] Add the structure below `48rem` for month, view switch, summary cards, category rows, plan rows and section headers to `apps/web/app/globals.css`, with text sizes from 13 pixels (FR-002, FR-004, FR-005, FR-008, research R6, R10, R12)
- [X] T030 [P] [US1] Use `Name` in `apps/web/app/(app)/dashboard/page.tsx`
- [X] T031 [P] [US1] Use `Name` in `apps/web/app/(app)/plan/page.tsx`
- [X] T032 [US1] Give the month navigation of `apps/web/app/(app)/transfers/page.tsx` a class of its own, so that it gets the same structure below `48rem` and stays visible. From `64rem` on it looks as before

**Checkpoint**: The main use of the app works on a phone.

---

## Phase 5: User Story 3 - I look up and change commitments on the phone (Priority: P2), pull request 2

**Goal**: Every entry of the list shows everything and opens with one tap.

**Independent Test**: Add a commitment on a phone, find it in the list, read everything the list shows on a computer, open it and change its amount.

### Tests

- [X] T033 [US3] _(test first)_ Add the commitment list to the list in `apps/web/tests/e2e/feature-007-layout.spec.ts` and observe the failures
- [X] T034 [US3] _(test first)_ Write `apps/web/tests/e2e/feature-007-commitments.spec.ts`: name, rhythm and amount at the same place in every entry; the mark beside the deadline (FR-019); the complete description; a tap at the edge of an entry opens it; one target per entry, named after the commitment (FR-020); a name of 200 letters stands completely on the page that opens; on a computer the link is still called "Bearbeiten"
- [X] T035 [US3] Replace the three tests "the new lines do not stretch the row" in `apps/web/tests/e2e/feature-006-commitment-list.spec.ts` by tests for the complete, visible description at the same three widths (FR-028). The one for 768 pixels is already replaced in pull request 1 (owner, 2026-12-19)

### Implementation

- [X] T036 [US3] Change the entry in `apps/web/app/(app)/commitments/page.tsx`: a class for the deadline, the part of the link text that names the commitment, `Name` for the section titles (research R7, R8)
- [X] T037 [US3] Add the structure of the entry and of the title with its button to `apps/web/app/globals.css`, below `48rem`. Remove the rule of feature 006 that shortens details in a narrow column, if no width needs it any more
- [X] T038 [US3] Show a name of more than 30 letters completely above the form in `apps/web/app/(app)/commitments/[id]/page.tsx`, below `64rem` (FR-003, research R9)

### Closing pull request 2

- [X] T039 [US3] Update `PROMOTE.md` (`Name`, classes) and run `pnpm verify`. Expected: 0 failed end-to-end runs (SC-008). If one of the 11 fails for another reason, report it to the owner (FR-030). Update `docs/known-e2e-failures.md`
- [X] T040 [US3] Compare the images at 1024 and 1280 pixels: no difference. Show the owner the pages at 390 and 768 pixels, before and after (FR-031)
- [X] T041 [US3] Go through [quickstart.md](./quickstart.md) step 5 for `Name` and the commitment list, and record the result in `verification.md` (FR-029)
- [X] T042 [US3] With the owner's go-ahead: publish `007-phone-months` and open pull request 2. Then wait until the owner has merged it

**Checkpoint**: The 11 known failures are gone.

---

## Phase 6: User Story 4 - Everything else works on the phone too (Priority: P3), pull request 3

**Goal**: Transfers, accounts, categories, editing and dialogs fit and can be used.

**Independent Test**: Rename and delete an account and a category on a phone, read the transfers of a month, and find the export.

### Tests

- [X] T043 [US4] Create branch `007-phone-remaining` from the updated `main`
- [X] T044 [US4] _(test first)_ Add all remaining pages to the list in `apps/web/tests/e2e/feature-007-layout.spec.ts`, so that it covers all 12, and observe the failures
- [X] T045 [US4] _(test first)_ Write `apps/web/tests/e2e/feature-007-remaining.spec.ts`: transfers with name, account, share, amount and total; "Umbenennen" and "Löschen" visible with a gap of at least 8 pixels, also at "Entfernen" of an amount (FR-023); rename and delete on a phone; every dialog fits at 390 × 844 and at 390 × 400, which is about what an on-screen keyboard leaves (FR-022)
- [X] T046 [P] [US4] _(test first)_ Extend `packages/ui/tests/table.test.tsx` with the explicit roles. The two checks for `<table>` accept attributes, and the one for the empty table MUST still fail if a table appears (research R11)

### Implementation

- [X] T047 [US4] Add the roles to `packages/ui/src/Table.tsx`, and its stacked structure below `48rem` to `apps/web/app/globals.css`
- [X] T048 [P] [US4] Use `Name` in `apps/web/app/(app)/settings/accounts/page.tsx` and `apps/web/app/(app)/settings/categories/page.tsx`. From `64rem` on, names look as before
- [X] T049 [P] [US4] Use `Name` in `apps/web/app/(app)/transfers/page.tsx` and add the structure of its rows to `apps/web/app/globals.css`
- [X] T050 [US4] Add the structure below `48rem` for the amount history, the single-month amounts, forms and dialogs to `apps/web/app/globals.css`, with the classes it needs in `apps/web/app/(app)/commitments/[id]/page.tsx` (FR-021, FR-022, FR-023)

**Checkpoint**: All 12 pages pass the layout tests.

---

## Phase 7: Closing (pull request 3)

- [X] T051 Check the edge cases of the spec that no test covers yet: text enlarged to 200 %, turning a tablet with the menu or a dialog open, offline and empty pages at 320 pixels. Add a test to `apps/web/tests/e2e/feature-007-remaining.spec.ts` for each, or record the result in `verification.md`
- [X] T052 Run `pnpm verify` completely and record every part in `verification.md`. Expected: all pass, and no accessibility finding at phone size
- [X] T053 Compare the images at 1024 and 1280 pixels for the last time, and show the owner all 12 pages at 390, 768 and 1280 pixels, before and after (FR-031, SC-009)
- [X] T054 Go through [quickstart.md](./quickstart.md) step 5 for the settings pages, and record the result in `verification.md` (FR-029)
- [X] T055 Owner: try the app on a real phone ([quickstart.md](./quickstart.md) step 6). Record what was found. A fault against the spec is fixed before the pull request
- [X] T056 Update `docs/known-e2e-failures.md` and `PROMOTE.md`, go through SC-001 to SC-009 in `verification.md`, and set the status in `spec.md` to implemented
- [X] T057 With the owner's go-ahead: publish `007-phone-remaining` and open pull request 3

---

## Dependencies

```text
Phase 1 Setup → Phase 2 Checks → Phase 3 (US2, PR 1) → Phase 4 (US1) → Phase 5 (US3, PR 2) → Phase 6 (US4) → Phase 7 (PR 3)
```

- **US2 before all others**: without it, no page has enough width.
- **US1 before US3 and US4**: both use `Name` (T028).
- US3 and US4 do not depend on each other.
- T003 MUST be done before the first change to the app. It cannot be made up for later without going back to `main`.

## Where each requirement is covered

| Requirement | Tasks |
|---|---|
| FR-001 to FR-008 (space, names) | Checks T005 to T007 on every page, added in T018, T024, T033, T044; built in T028 to T031, T036 to T038, T047 to T050 |
| FR-009 to FR-017 (navigation, orientation) | T008 to T018; the month (FR-012) in T025, T029, T032 |
| FR-018 to FR-023 (screens) | T025, T029, T034, T036, T037, T045, T047, T050; targets (FR-023) also in T014 |
| FR-024 (computer unchanged) | T003, T020, T040, T053 |
| FR-025, FR-026 (texts, design system) | T013; `pnpm verify` in T019, T039, T052 |
| FR-027 to FR-031 (checks) | T005 to T007, T017, T019 to T021, T035, T039 to T041, T052 to T056 |
| SC-001 to SC-003 | T044, T052 |
| SC-004, SC-006 | T025, T008 |
| SC-005 | T008: every page is reached with the menu button and one entry |
| SC-007 | T039, by the existing test in `us2-capture.spec.ts` |
| FR-032, SC-010 (new commitment) | T058, T059 |
| SC-008, SC-009 | T039, T052; T020, T040, T053 |

## Parallel work

Most tasks change `apps/web/app/globals.css` and therefore run one after the other. Possible at the same time:

- Phase 3: T009 beside T008; T015 and T016 after T014.
- Phase 4: T026 beside T025; T030 and T031 after T028 and T029.
- Phase 6: T046 beside T045; T048 beside T049.
- End-to-end tests at phone and computer size, each with its own server and database.

## Implementation strategy

1. Phases 1 to 3: every page is usable at full width. Already better than today.
2. Phase 4 is the **MVP**: the month can be read on a phone. Phase 5 follows in the same pull request, because both are needed to remove the 11 known failures.
3. Phases 6 and 7 complete the remaining pages.
