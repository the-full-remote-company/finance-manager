---
description: "Task list for 010-design-foundation"
---

# Tasks: Design Foundation

**Status**: Draft, waiting for the owner's approval

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md) (R1 to R12), [data-model.md](./data-model.md), [contracts/](./contracts/), [design-system-needs.md](./design-system-needs.md), [quickstart.md](./quickstart.md), images in [preview/](./preview/)

**Tests**: MANDATORY. Test-first in `packages/core` (Article III). No existing test is removed, skipped or weakened (FR-023).

**Organization**: One phase per pull request, because each is built in a thread of its own that starts with nothing but this repository. The story labels show which user story a task serves.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **_(test first)_**: MUST be seen to fail for the intended reason before the code is written. A missing module or a type error is not the intended reason. The reason goes into `verification.md`.

## Rules for every phase

**Start**

1. The previous pull request is merged. The branch starts from the current `main`. The app may give it another name than this file does.
2. Read `AGENTS.md`, this file, the documents above that the phase names, and "Handover" in `specs/010-design-foundation/verification.md`.
3. Note the result of `pnpm test:e2e` on `main` before the first change. Only then can a failure be told apart from an old one ([docs/known-e2e-failures.md](../../docs/known-e2e-failures.md)).

**While working**

- Only the pages and parts of the phase change. A problem outside the spec is reported to the owner, not fixed in passing.
- Existing amounts, texts, field names and labels stay, unless a requirement names the change (FR-022).
- Every page of the phase keeps the floor of FR-018, FR-019 and FR-021: contrast, targets, nothing told by a bar or colour alone, and everything feature 007 requires below 1024 pixels.
- Components use the names of the replacements (`--app-*`), never the value behind them (FR-034). No `color-mix()`: `lint:styles` rejects it.
- Tests that describe the old look are listed in [contracts/components.md](./contracts/components.md). Any other failing test is a finding.
- The owner's database `finance` is never used. Files, commits, images and pull requests contain made-up data only: the repository is public.

**Done**, for every pull request

- [quickstart.md](./quickstart.md) steps 2 to 4 for the pages of the phase, then `pnpm verify` once at the end.
- `PROMOTE.md` in the same commit as the component, class or replacement it describes (FR-033, FR-035).
- Keyboard pass recorded in `verification.md`. An agent cannot do a screen-reader pass: it says so and hands it to the owner with the exact steps.
- Finished tasks are ticked here. "Handover" in `verification.md` says what the next thread must know.
- The owner sees images of the changed pages before and after, on a computer and a phone.
- The branch is published and the pull request opened only with the owner's go-ahead. It names the articles it touches and the existing tests it changed. Only the owner merges.

---

## Phase 1: Navigation and basic parts, pull request 1

**Serves**: User Story 4 (P2), basis for User Story 5 (P2). First, because every page stands inside it.

**Goal**: Light navigation with icons on every page, and the first shared components.

**Independent Test**: Reach every page by mouse, touch and keyboard at 390, 768 and 1280 pixels.

**Read**: R1, R2, R7, R9, R12; contracts/components.md; `specs/007-phone-layout/contracts/navigation.md`, which stays valid below 1024 pixels. Images: all, for the navigation.

### Setup

- [ ] T001 Create branch `010-navigation` from `main` and `specs/010-design-foundation/verification.md` with the sections "Baseline", "Results", "Handover"
- [ ] T002 Create `specs/010-design-foundation/screens/screens.config.ts` and `screens.spec.ts` after the pattern of `specs/007-phone-layout/screens/`: all 12 pages at 390, 768 and 1280 pixels, and a second output with every visible amount of each page as text, for one month with a surplus and one with a shortfall, in both views. The data has every rhythm, a reserve, a change of amount and a single-month amount. Ignore `screens/out` in `.gitignore`. Run it on `main` as `before`, and run it twice to show that the amounts do not differ by themselves

### Tests

- [ ] T003 [US4] _(test first)_ Write `apps/web/tests/e2e/feature-010-navigation.spec.ts`: at 1280 pixels no top bar, a column with the name of the app, seven pages with icon and name, the user and "Abmelden", still in view after scrolling and at a height of 400 pixels; the open page marked by `aria-current` and bold text; "Zum Inhalt springen" takes no space without focus and appears with the first key press (FR-006, FR-009). At 390 and 768 pixels the menu button as before (FR-007). Accessibility scan at each width, also with forced colours and 200 % text
- [ ] T004 [P] [US4] _(test first)_ Change the expected name in `apps/web/tests/unit/pages.test.ts` to "Übersicht" (FR-008) and expect an icon for each of the seven pages
- [ ] T005 [P] [US5] Write `packages/ui/tests/icon.test.tsx`, `card.test.tsx`, `page-header.test.tsx` and `notice.test.tsx` for the rules in contracts/components.md

### Implementation

- [ ] T006 [US5] Add the block of replacements to `apps/web/app/globals.css` with one `--app-*` name per need 1 to 6 of [design-system-needs.md](./design-system-needs.md) and its number as a comment, and rules for need 2 and 7 (R2). List all seven in `PROMOTE.md`. A test in `apps/web/tests/e2e/feature-010-navigation.spec.ts` measures the border of a field on the sign-in page: at least 3:1 (SC-003)
- [ ] T007 [US5] Create `packages/ui/src/styles/components.css` and import it in `apps/web/app/globals.css` into the layer `app`, after `tailwindcss` (R1). It holds the ground, the cards, the use of the accent and the sizes of titles and text (FR-001 to FR-004, contracts/components.md "Look")
- [ ] T008 [P] [US5] Create `packages/ui/src/Icon.tsx` with the 13 drawings `home`, `plan`, `list`, `transfer`, `account`, `category`, `data`, `menu`, `previous`, `next`, `calendar`, `down`, `plus`: 24 by 24, lines of 2 in `currentColor`, drawn as in the images (R7)
- [ ] T009 [P] [US5] Create `packages/ui/src/Card.tsx`, `PageHeader.tsx` and `Notice.tsx` (FR-031), and export them with `Icon` in `packages/ui/src/index.ts`
- [ ] T010 [US4] Add an icon to every entry in `apps/web/lib/pages.ts`, and set `nav.dashboard` to "Übersicht" in `apps/web/messages/de.json`
- [ ] T011 [US4] Rework `apps/web/app/(app)/_components/app-shell.tsx`, `app-nav.tsx`, `app-topbar.tsx`, `account-actions.tsx` and their rules in `apps/web/app/globals.css` until T003 passes (R9). Only one place shows the user and signing out at a time. The rules for "Zum Inhalt springen" leave the width query
- [ ] T012 [US5] Use `Notice` in `apps/web/app/(app)/_components/month-content.tsx`. The status region stays in the page before its text does. Use `PageHeader` on the overview, the plan and the commitment list, and `Card` for the existing cards of overview and plan. Remove the rules they replace from `apps/web/app/globals.css`
- [ ] T013 [US4] Adapt `openMenu` in `apps/web/tests/support/layout.ts`: today it waits for the top bar, which a computer no longer shows. Then adapt `feature-003-shell.spec.ts` and `feature-007-navigation.spec.ts` in `apps/web/tests/e2e/`, only where they describe the computer or the name "Dashboard"
- [ ] T014 Close the pull request as described under "Done"

**Checkpoint**: Every page has the new navigation. The content of most pages looks as before.

---

## Phase 2: Overview and monthly plan, pull request 2 🎯 MVP

**Serves**: User Story 1 (P1).

**Goal**: What is left, how the income is divided, and the largest categories first.

**Independent Test**: Open both pages with a surplus, exactly zero and a shortfall, and compare every amount with `main`.

**Read**: R4 (first paragraph), R6, R8, R10; data-model.md "Order of categories and lines"; contracts/components.md. Images: `overview`, `plan`, `phone-overview`. The card with the twelve months comes in phase 3.

### Tests

- [ ] T015 [US1] Create branch `010-overview-plan` from `main` and run `specs/010-design-foundation/screens` as `before`
- [ ] T016 [US1] _(test first)_ Add to `packages/core/tests/dashboard/aggregate.test.ts`: categories, their lines and the income by amount, then by German name ("Äpfel" before "Birnen"), then by id, whatever the order of the input; no amount changes (FR-012)
- [ ] T017 [P] [US1] Write `packages/ui/tests/summary.test.tsx`, `share-bar.test.tsx`, `month-nav.test.tsx`, `view-switch.test.tsx` and `list-row.test.tsx`. For the bar: surplus, exactly zero, shortfall, income of zero, nothing at all, a very small share, the largest possible amount. It never exceeds 100 % (R6)
- [ ] T018 [P] [US1] _(test first)_ Write `apps/web/tests/unit/format-month.test.ts`: "2026-12" gives "Dezember 2026", also with the time zone `America/New_York` (R10)
- [ ] T019 [US1] _(test first)_ Write `apps/web/tests/e2e/feature-010-overview.spec.ts` for both pages: available amount is the largest text; income, expenses, reserves and rest with their amounts; "Ausgaben" is the same amount in the summary and in the card below (FR-010); shortfall in words and with a minus (FR-011); the same order after reloading; checks of quickstart step 3

### Implementation

- [ ] T020 [US1] Sort in `packages/core/src/dashboard/aggregate.ts` until T016 passes (R8)
- [ ] T021 [P] [US1] Create `Summary.tsx`, `ShareBar.tsx`, `MonthNav.tsx`, `ViewSwitch.tsx` and `ListRow.tsx` in `packages/ui/src/`, with styles in `packages/ui/src/styles/components.css`. The structure for phones is that of feature 007 (`specs/007-phone-layout/contracts/layout.md`)
- [ ] T022 [P] [US1] Create `apps/web/lib/format-month.ts` until T018 passes, and `apps/web/lib/use-planning-month.ts` for horizon, month and stored view. The key `finance.dashboard.presentation` stays
- [ ] T023 [US1] Build `apps/web/app/(app)/dashboard/page.tsx` from the components
- [ ] T024 [US1] Build `apps/web/app/(app)/plan/page.tsx` from the components. Its title is now visible on a computer. A summary label is no heading: `us5-reserves.spec.ts` expects no heading "Rücklagen" when there are none
- [ ] T025 [US1] Remove the styles that nothing uses any more from `apps/web/app/globals.css`, and move those of `Name` to `packages/ui/src/styles/components.css`
- [ ] T026 [US1] Adapt `support/layout.ts`, `e2e/feature-004-appearance`, `feature-005-amount-entry`, `feature-005-edit-amount`, `feature-006-direction`, `feature-006-selected-month`, `feature-007-layout`, `feature-007-months`, `feature-007-names`, `feature-003-plan` and `us8-amount-history` in `apps/web/tests/`, where they look for the old classes. "Ausgaben 900,00 €" in `feature-006-direction` becomes two amounts that add up to it
- [ ] T027 [US1] Compare the amounts with `before` (SC-004). The only difference allowed: expenses with reserves appear as two amounts. Then close the pull request as described under "Done". The owner reviews `aggregate.ts` in person

**Checkpoint**: The main pages have the new look.

---

## Phase 3: The next twelve months, pull request 3

**Serves**: User Story 3 (P2).

**Goal**: Expensive months are visible in advance.

**Independent Test**: Compare each of the twelve amounts with the summary of that month, in both views.

**Read**: R3 to R6, R12; data-model.md; contracts/outlook.md. Images: `overview`, `phone-overview`.

**Before the start**: The plan says that the repair of the smoothed amounts (plan, "Known limits") is merged before this phase. If it is, R4, contracts/outlook.md and "Known limits" are first brought in line with it and shown to the owner. If it is not, ask the owner before starting.

### Tests

- [ ] T028 [US3] Create branch `010-twelve-months` from `main`, check the condition above, and run `specs/010-design-foundation/screens` as `before`
- [ ] T029 [US3] _(test first)_ Write `packages/core/tests/dashboard/outlook.test.ts` with the cases of contracts/outlook.md, "Tests", first row. Every month is compared with `aggregateMonth`, not with numbers copied from the new code
- [ ] T030 [US3] _(test first)_ Write `packages/api/tests/dashboard-outlook.test.ts`: rules 1, 2 and 3 of contracts/outlook.md, for 12 months and 2 views, with a change of amount and a single-month amount; two workspaces; no session
- [ ] T031 [P] [US3] Write `packages/ui/tests/outlook-chart.test.tsx`: twelve columns, highlighted month, income that changes, shortfall with stripes and their explanation in words, one very expensive month, sentence of FR-027 with one, several and only equal amounts, list with all amounts, whole euros rounded for display only
- [ ] T032 [US3] _(test first)_ Write `apps/web/tests/e2e/feature-010-twelve-months.spec.ts`: 12 of 12 amounts equal the summary in both views (SC-005); the list by keyboard; the five states of data-model.md; a failed request leaves the summary usable; readable offline after one visit; new amounts after a commitment was changed (FR-030); on a phone only the amounts of FR-029; checks of quickstart step 3

### Implementation

- [ ] T033 [US3] Create `packages/core/src/dashboard/outlook.ts` and export it in `packages/core/src/dashboard/index.ts` until T029 passes (FR-026). It returns `months[].income`, `months[].combinedTotal`, `months[].remaining` and `highestMonth` as defined in [data-model.md](./data-model.md)
- [ ] T034 [US3] Add `outlook` to `packages/api/src/routers/dashboard.ts` until T030 passes. Loading and mapping of the rows is shared with `month`. At most three database queries. Then run `pnpm --filter @finance/api openapi:generate`
- [ ] T035 [P] [US3] Create `packages/ui/src/OutlookChart.tsx` with its styles (FR-024, FR-025, FR-028, FR-029, R5). The lighter fill never contains text (R2)
- [ ] T036 [US3] Create `apps/web/lib/use-outlook.ts` with the states of data-model.md, using `fileMonth` and `stateOf` from `apps/web/lib/use-month-figures.ts`
- [ ] T037 [US3] Create `apps/web/app/(app)/_components/outlook-card.tsx`, add its texts to `apps/web/messages/de.json`, and place it below the summary (FR-013) in `apps/web/app/(app)/dashboard/page.tsx`. It loads by itself and never delays the summary
- [ ] T038 [US3] Run the tests for speed in `apps/web/tests/e2e/us3-dashboard.spec.ts` (feature 001, SC-006), compare the amounts of all pages with `before`, and close the pull request as described under "Done"

**Checkpoint**: The overview is complete.

---

## Phase 4: Commitments and transfers, pull request 4

**Serves**: User Story 2 (P1), first half.

**Goal**: Grouped fields, calm lists, the month in words.

**Independent Test**: Add, find, open and change a commitment, and read the transfers, on a phone and a computer.

**Read**: R10, R11; contracts/components.md. Images: `commitments`, `commitment-edit`, `transfers` and their `phone-*`.

### Tests

- [ ] T039 [US2] Create branch `010-commitments-transfers` from `main` and run `specs/010-design-foundation/screens` as `before`
- [ ] T040 [P] [US2] Write `packages/ui/tests/field-group.test.tsx`: group with a name, heading level, fields in the order given
- [ ] T041 [US2] _(test first)_ Write `apps/web/tests/e2e/feature-010-commitments.spec.ts`: no letter icon (FR-005); the three groups on the new and the opened commitment, with the fields of R11 in the same order for eye and keyboard; amount history and single-month amounts beside the form at 1280 pixels and below it at 768 and 390 (FR-015); removing actions differ by more than colour (FR-017); transfers with "Dezember 2026" and the arrows of the other pages (FR-014); checks of quickstart step 3

### Implementation

- [ ] T042 [US2] Create `packages/ui/src/FieldGroup.tsx` with its styles and export it. Adapt the look of `Select`, `DatePicker` and `AmountField` only through styles
- [ ] T043 [P] [US2] Build `apps/web/app/(app)/commitments/page.tsx` from `PageHeader`, `Card` and `ListRow`. On a phone the whole entry stays one link with the name of the commitment (feature 007, FR-020). The order of the list stays
- [ ] T044 [US2] Group the fields in `apps/web/app/(app)/commitments/new/page.tsx`. Waiting for accounts and categories (feature 007, FR-032) stays as it is
- [ ] T045 [US2] Do the same in `apps/web/app/(app)/commitments/[id]/page.tsx`, and place the two panels beside the form from 1024 pixels on. Each keeps its own form. Months of single amounts in words
- [ ] T046 [P] [US2] Build `apps/web/app/(app)/transfers/page.tsx` from `PageHeader`, `MonthNav`, `Card` and `ListRow`, with `use-planning-month.ts` without the view
- [ ] T047 [US2] Adapt `support/amount-entry.ts`, `support/layout.ts`, `e2e/feature-005-amount-entry`, `feature-005-edit-amount`, `feature-006-commitment-list`, `feature-007-commitments`, `feature-007-layout`, `feature-007-months`, `feature-007-names`, `feature-007-new-commitment`, `feature-007-remaining` and `us2-capture` in `apps/web/tests/`, where they look for the old classes, the letter icon or the old month
- [ ] T048 [US2] Remove styles that nothing uses any more from `apps/web/app/globals.css`, compare the amounts with `before`, and close the pull request as described under "Done"

**Checkpoint**: Only settings and sign in still look as before.

---

## Phase 5: Settings, sign in and final comparison, pull request 5

**Serves**: User Story 2 (P1), second half, and User Story 5 (P2).

**Goal**: All 12 pages belong together, and nothing exists twice.

**Independent Test**: Go through all 12 pages at 390, 768 and 1280 pixels and compare them with the images.

**Read**: contracts/components.md; spec, "Success Criteria". Images: `accounts`, `sign-in`.

### Tests

- [ ] T049 [US2] Create branch `010-settings-sign-in` from `main` and run `specs/010-design-foundation/screens` as `before`
- [ ] T050 [US2] _(test first)_ Write `apps/web/tests/e2e/feature-010-settings.spec.ts`: accounts, categories, data management and their dialogs, sign in, register and confirm; name of the app and a card of limited width (FR-016); deleting differs by more than colour (FR-017); checks of quickstart step 3
- [ ] T051 [US5] _(test first)_ Write `apps/web/tests/e2e/feature-010-all-pages.spec.ts` for all 12 pages at 320, 390, 768 and 1280 pixels: no sideways scrolling, no text below 13 pixels except `.pill`, borders of all fields and secondary buttons at least 3:1, targets at least 44 pixels, accessibility scan (SC-002, SC-003, SC-006)

### Implementation

- [ ] T052 [P] [US2] Build `settings/accounts/page.tsx` and `settings/categories/page.tsx` in `apps/web/app/(app)/` from `PageHeader` and `Card`. Give `Table` and `Modal` in `packages/ui/src/` the new look without changing their properties
- [ ] T053 [P] [US2] Build `apps/web/app/(app)/settings/data/page.tsx` from two cards
- [ ] T054 [P] [US2] Create `apps/web/app/(auth)/layout.tsx` with the name of the app and the card. What the three pages do, their messages and where the focus goes stay unchanged
- [ ] T055 [US2] Adapt `support/layout.ts`, `e2e/feature-007-layout` and `feature-007-remaining` in `apps/web/tests/`, where they look for the old classes
- [ ] T056 [US5] Search all pages for parts that exist in more than one way and for replacements defined twice (SC-007). Remove unused styles from `apps/web/app/globals.css` and unused texts from `apps/web/messages/de.json`. Check every row of `PROMOTE.md`, also the table "Darker than the design system"

### Final comparison

- [ ] T057 Go through SC-001 to SC-008 and record each result in `specs/010-design-foundation/verification.md`. The owner compares the 12 pages with the images, on a computer and on the own phone
- [ ] T058 Set the status of `spec.md` to implemented, as the owner decides, and close the pull request as described under "Done"

---

## Dependencies

```text
Phase 1 ──▶ Phase 2 ──▶ Phase 3 ──▶ Phase 4 ──▶ Phase 5
                          ▲
        repair of the smoothed amounts
```

Each phase starts after the previous pull request is merged. If the repair takes longer, phase 4 can
run before phase 3: neither needs the other. The owner decides that.

## Parallel work within a phase

- Phase 1: T004 and T005; T008 and T009.
- Phase 2: T017 and T018; T021 and T022.
- Phase 3: T031 beside T029 and T030; T035 beside T033 and T034.
- Phase 4: T043 and T046, after T042.
- Phase 5: T052, T053 and T054.

## Implementation strategy

Phases 1 and 2 are the smallest useful result: new navigation and the two main pages. After every
phase the app can be used and released, only the look is mixed until phase 5.
