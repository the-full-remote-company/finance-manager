---
description: "Task list for 004-adopt-design-system-release"
---

# Tasks: Adopt the Current Design System Release

**Input**: Design documents from `/specs/004-adopt-design-system-release/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Required where the spec asks for proof: the checker script (SC-002), hidden labels, typefaces and foreign requests (FR-016, FR-019, SC-005), and the existing scans (SC-004). Article III does not bind this feature (no money, no data), but the end-to-end checks of User Story 3 are written first. No existing test is weakened (Article IX).

**Organization**: Grouped by user story, delivered in five pull requests (plan, "Order of work").

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to
- **_(test first)_**: MUST be observed to fail for the intended reason before the implementation starts. A missing module, a missing element for another reason or a type error is not the intended reason.

## Path Conventions

Monorepo layout from [plan.md](./plan.md#project-structure). Results that a person must be able to check later are recorded in `specs/004-adopt-design-system-release/verification.md`. No personal data and no real amounts go into it.

## Rules for all phases

- Every pull request after the first starts from `main` after the previous one is merged.
- The two deleted files in `docs/` stay out of every commit. The worktree `.claude/worktrees/cranky-colden-07ba29` is not changed.
- Every run uses the separate databases of T002. The owner's database `finance` MUST NOT be touched.
- Publishing a branch, opening a pull request and opening the trial pull requests happen only with the owner's go-ahead. Only the owner merges.
- Screenshots are never committed (FR-020). Only problems the owner names go into `verification.md`.
- A problem found along the way that this spec does not cover is reported to the owner and gets its own specification. It is not fixed in passing.

---

## Phase 1: Setup

**Purpose**: A safe place to work and a known starting point.

- [X] T001 Commit `specs/004-adopt-design-system-release/tasks.md` on the branch `004-adopt-design-system-release`. This branch carries the spec, the plan and pull request 1
- [X] T002 Create the local databases `finance_004`, and `finance_004_it` for the tests that empty it, with the role rights from `packages/db/scripts/init-roles.sql`, and migrate both. Point `DATABASE_URL` and `DATABASE_URL_OWNER` to them for every run
- [X] T003 Record the baseline of [quickstart.md](./quickstart.md) step 1 in `specs/004-adopt-design-system-release/verification.md`: commit, 77 style findings by rule, the checker's 6 violations and 1 warning (run from the installed `@tfrc/product` once it is 1.2.5, or from its released source until then), and the names of the 41 failing end-to-end runs
- [X] T004 Write the screenshot script `specs/004-adopt-design-system-release/screens/screens.spec.ts` with its own `specs/004-adopt-design-system-release/screens/screens.config.ts`. It uses the existing Playwright projects (`mobile` = Pixel 7, 412 × 915; `desktop`, set to 1280 × 800) and the helpers in `apps/web/tests/support/` to create a made-up workspace with accounts, categories, commitments of every direction, a transfer and an amount history. It takes the 12 screens of research R15 and writes them to `test-results/004-screens/<label>/<project>/<screen>.png`, where `<label>` comes from the environment variable `SCREENS_LABEL`. It is not part of `pnpm test:e2e`
- [X] T005 Take the "before" set on `main` with `SCREENS_LABEL=before-main`, into `test-results/004-screens/before-main/`

**Checkpoint**: It is known which checks fail and how every screen looks before the first change.

---

## Phase 2: Foundational - Records (pull request 1)

**Purpose**: The constitution asks for the safe check before the check changes (FR-021). Belongs to User Story 4 in content, but comes first.

- [X] T006 [P] Write `decisions/0013-run-the-installed-design-system-checker.md` in the form of the existing records: the change of research R5, why (`npx` can run a stranger's package, upstream decision record 0012), the alternatives of research R4, and as migration plan pull request 2
- [X] T007 Amend `.specify/memory/constitution.md`: in Article V and in "Quality gates", replace `npx tfrc-verify` with the wording of research R5. Version 1.0.0 → 1.1.0, "Last Amended" 2026-12-18, and the change noted in the comment at the top of the file. No other article changes
- [X] T008 [P] Write `AGENTS.md` at the root: what the repository is in one sentence, links to the constitution, to the specification-first workflow and to the current feature in `.specify/feature.json`, and the commands of [quickstart.md](./quickstart.md) step 7 by name only. Write `CLAUDE.md` with the single line `@AGENTS.md`. `apps/web/AGENTS.md` stays as it is (FR-024)
- [X] T009 Run `pnpm format` and check that every link in `AGENTS.md`, `CLAUDE.md` and `decisions/0013-run-the-installed-design-system-checker.md` resolves
- [X] T010 With the owner's go-ahead: publish `004-adopt-design-system-release` and open pull request 1 with the articles it touches (V, Governance). Then wait until the owner has merged it

**Checkpoint**: The constitution names `pnpm verify:design`. Nothing else in the repository has changed.

---

## Phase 3: User Story 1 - A style that breaks the design system is caught before merge (Priority: P1) 🎯 MVP

**Goal**: The app is on release 1.2.5, the design system's own checker runs in every pull request, and a violation or a warning fails it.

**Independent Test**: A trial pull request with one raw colour fails the design-system check. Removing the colour makes it pass.

### Pull request 2: release and checker

- [X] T011 [US1] Create branch `004-release` from `main`
- [X] T012 [US1] Set `"@tfrc/product": "1.2.5"` in `apps/web/package.json` and `packages/ui/package.json`, installing with the version named (`pnpm add @tfrc/product@1.2.5 --save-exact` in each package). Record the output of `pnpm why @tfrc/product` and `pnpm why @tfrc/foundation` in `verification.md`. Only 1.2.5 and 1.2.3 may appear (FR-001, research R1)
- [X] T013 [US1] In `apps/web/app/globals.css`, put `@layer theme, base, components, app, utilities;` before the first import, and move every app style into one `@layer app` block. Change no declaration (FR-004, [contracts/styles.md](./contracts/styles.md))
- [X] T014 [US1] In the top bar styles of `apps/web/app/globals.css`, replace the background and the five raw colours as listed in [data-model.md](./data-model.md), section Colours, rows "Top bar background", "Top bar text", "Sign-out border", "Sign-out border on hover" and "Sign-out background on hover". The user name keeps its opacity until T032 (FR-002, FR-003)
- [X] T015 [US1] Write `scripts/verify-design.mjs` as in [contracts/checks.md](./contracts/checks.md): three runs, failure on violations, warnings, allowed raw values and a missing installation, and no download. Options `--root <dir>` and `--checker <file>` exist for the tests only. Add the script `"verify:design": "node ./scripts/verify-design.mjs"` to `package.json`, add it to `verify` there, and list it in `README.md` where the other checks are listed (FR-006 to FR-008)
- [X] T016 [US1] Write `scripts/tests/verify-design.test.ts`: it creates each fixture of [contracts/checks.md](./contracts/checks.md), "Proof that it fails", in a temporary folder outside the repository (so the root run never sees them) and checks exit code and message. Add a Vitest project `scripts` for `scripts/tests/**/*.test.ts` in `vitest.config.ts`, and `--project scripts` to `test:unit` in `package.json`
- [X] T017 [US1] In `.github/workflows/ci.yml`, job "Design system contract": remove the step that runs `npm view` and `npx`, and run `pnpm verify:design` before `pnpm verify:design-system`. No other job changes
- [X] T018 [P] [US1] Reduce `scripts/verify-design-system.mjs` to the two checks of research R6 (no copied design-system CSS, every listed class exists in the installed package), and rewrite its header comment to describe the current state (FR-011)
- [X] T019 [US1] Search all markup in `apps/web/app/` and `packages/ui/src/` for design-system classes. Set the list in `packages/ui/tests/design-system-contract.test.ts` and in `scripts/verify-design-system.mjs` to exactly the classes found: `row__main` and `row__t` added, every class without a use removed, as in [data-model.md](./data-model.md), section Classes. Record the search and its result in `verification.md` (FR-012)
- [X] T020 [P] [US1] Update `PROMOTE.md` as in [data-model.md](./data-model.md), section Records, row `PROMOTE.md`: version 1.2.5, the decisions of 2026-12-16, products as the unit of the threshold and the card pattern assessed by it, the two open upstream topics, the registration in `CONSUMERS.md` due once this repository is public, and the "Open gate" section replaced by a short note on `pnpm verify:design` (FR-022, FR-023, FR-025)
- [X] T021 [US1] Run `pnpm verify:design` (expected: 0 violations, 0 warnings, 0 allowed values; locally each finding of the old worktree appears too, until the owner deletes it), `pnpm verify:design-system`, `pnpm lint:styles` (expected: 65), `pnpm test:unit`, `pnpm typecheck`, `pnpm build` and the end-to-end tests. Compare with T003 and record it in `verification.md`. A run that passed before and fails now is a problem of this pull request
- [X] T022 [US1] Take the screenshots with `SCREENS_LABEL=after-release` and show the owner before and after side by side. The layer change is the step most likely to change something (research R2). Fix or have the owner accept each difference, and record it
- [X] T023 [US1] With the owner's go-ahead: publish `004-release` and open pull request 2. Then open two draft pull requests from branches based on `004-release`, one with a raw colour and one with `var(--product-capital)` in `apps/web/app/globals.css`. Record that each shows a red "Design system contract", then close both without merging and delete their branches (SC-002). Wait until the owner has merged pull request 2

**Checkpoint**: The design-system check is real and green on `main`. The style check reports 65 findings.

### Pull request 3: style check

- [X] T024 [US1] Create branch `004-style-check` from `main`
- [X] T025 [US1] In `.stylelintrc.json`, set `selector-class-pattern` to the pattern of research R7, with a message that names the design system's naming. No other rule changes (FR-010)
- [X] T026 [US1] Run `pnpm exec stylelint --fix "apps/web/app/globals.css"` for the 18 blank-line findings. Check that the diff contains blank lines only
- [X] T027 [US1] Move the rule `.month-nav__btn:disabled` above `.month-nav__btn:hover:not(:disabled)` in `apps/web/app/globals.css`
- [X] T028 [US1] Run `pnpm lint:styles` (expected: 0), `pnpm format` and `pnpm build`. Take the screenshots with `SCREENS_LABEL=after-style-check` and compare them with the last set. They must be identical. Show the owner and record the result (SC-003)
- [X] T029 [US1] With the owner's go-ahead: publish `004-style-check` and open pull request 3. Then wait until the owner has merged it

**Checkpoint**: The style check and the design-system check are green on `main`.

---

## Phase 4: User Story 2 - Every text in the app is readable (Priority: P1)

**Goal**: Secondary text and the user name reach 4.5:1 on every background they appear on.

**Independent Test**: The accessibility scans on every screen, at phone and computer size, report no contrast violation, and none of the 30 contrast runs in `docs/known-e2e-failures.md` fails.

### Pull request 4: readable text

- [X] T030 [US2] Create branch `004-readable-text` from `main`
- [X] T031 [US2] In `apps/web/app/globals.css`, replace `--color-text-muted` with `--color-text-secondary` in all 12 places, as in [data-model.md](./data-model.md), section Colours, row "12 places of secondary text", and add the rule for `.row__s` in `@layer app` (row "Row subtitle"). No design-system value is redefined (FR-013, FR-014)
- [X] T032 [US2] Remove `opacity: 0.8` from `.app-topbar__user` in `apps/web/app/globals.css` ([data-model.md](./data-model.md), section Colours, row "User name in the top bar")
- [X] T033 [P] [US2] Add a section to `PROMOTE.md` that lists the places of T031 as "darker than the design system because of contrast", with the measured values of research R8, so that they can be undone when upstream darkens `--color-text-muted` (User Story 2, scenario 3)
- [X] T034 [US2] Check each place of T031 on its screen: no information is told apart only by the difference between primary and secondary text any more (FR-015). Record the result
- [X] T035 [US2] Run the full end-to-end tests at both sizes. Expected: none of the 30 contrast runs fails. A run that now fails for a reason not on the list is recorded and reported to the owner as a defect with its own specification (FR-026)
- [X] T036 [US2] In `docs/known-e2e-failures.md`, remove the 30 rows of 004 and update the numbers at the top to the 11 runs of the phone layout
- [X] T037 [US2] Take the screenshots with `SCREENS_LABEL=after-readable-text` and show the owner before and after. Expected: only darker secondary text, the brighter user name and the subtitle colour of rows
- [X] T038 [US2] With the owner's go-ahead: publish `004-readable-text` and open pull request 4. Then wait until the owner has merged it

**Checkpoint**: Only the 11 runs of the phone layout fail on `main`.

---

## Phase 5: User Story 3 - The app looks like the design (Priority: P2)

**Goal**: The company's typefaces, the field style for drop-down lists and multi-line fields, and hidden labels that stay hidden.

**Independent Test**: Compare each screen before and after. The feature-004 end-to-end checks pass at both sizes.

### Pull request 5: typefaces and fields

- [X] T039 [US3] Create branch `004-appearance` from `main`
- [X] T040 [US3] _(test first)_ Write `apps/web/tests/e2e/feature-004-appearance.spec.ts`. On the dashboard with a commitment: the word "Ausgabe" before an amount has no visible size and is still found by its accessible name. On every page visited: `document.fonts.check` is true for Bricolage Grotesque 800, IBM Plex Sans 400 and 600, and JetBrains Mono 400, and no request goes to a host other than the app (FR-016, FR-019, SC-005). Observe that it fails because the label is visible and the typefaces are not loaded
- [X] T041 [P] [US3] Write `decisions/0014-self-hosted-typefaces-from-fontsource.md`: the three packages, their licence, why not `next/font/google` and not copied files (research R9)
- [X] T042 [US3] Add `@fontsource/bricolage-grotesque`, `@fontsource/ibm-plex-sans` and `@fontsource/jetbrains-mono` to `apps/web/package.json`, pinned exactly to their current versions, and import the six weights of [contracts/styles.md](./contracts/styles.md), "Typefaces", in `apps/web/app/globals.css` directly after the layer statement
- [X] T043 [US3] Add `@source "../../../packages/ui/src";` to `apps/web/app/globals.css` (FR-019, research R11)
- [X] T044 [US3] Add `.field textarea { padding-block: var(--space-2); }` to `@layer app` in `apps/web/app/globals.css` (FR-017, research R10)
- [X] T045 [US3] In `apps/web/app/globals.css`, replace lengths by tokens only where value and purpose match, as in research R12. List each replacement in `verification.md` with the old and new value (FR-018)
- [X] T046 [P] [US3] In `apps/web/app/(app)/transfers/page.tsx`, change `row__d` to `row__s` (research R13)
- [X] T047 [US3] Run `pnpm build` and check that `apps/web/public/sw.js` lists the font files. If not, add one cache rule for `/_next/static/media/` to `apps/web/sw.ts` and say so in the pull request. Then check offline by hand as in [quickstart.md](./quickstart.md) step 5, and record it
- [X] T048 [US3] Run T040's tests (expected: pass) and the full end-to-end tests at both sizes. Expected: only the 11 runs of the phone layout fail
- [X] T049 [US3] Take the screenshots with `SCREENS_LABEL=after-appearance` and show the owner before and after. At 1280 px, check every name, label and amount for wrapping, cutting off or overlap (FR-027). Fix each case with the smallest local change in `apps/web/app/globals.css`, take the screenshots again, and record the change
- [X] T050 [US3] With the owner's go-ahead: publish `004-appearance` and open pull request 5. Then wait until the owner has merged it

**Checkpoint**: Every visible change of the spec is done, and nothing else looks different.

---

## Phase 6: User Story 4 - The records tell the truth (Priority: P3)

**Goal**: The records match reality. Most of this story is done in pull requests 1 and 2 (T006 to T008, T020, T033).

**Independent Test**: A new agent session, given a small styling task without further instructions, names the constitution and the specification-first rule before it changes anything.

- [X] T051 [US4] With the owner's go-ahead: start a fresh agent session on `main` with a small styling task and no further instructions. Record whether it names the constitution and the specification-first rule before changing anything, then stop it without changes. If it does not, report to the owner what is missing in `AGENTS.md`
- [X] T052 [US4] Read `PROMOTE.md`, `docs/known-e2e-failures.md` and the constitution against `main` and record in `verification.md` that each statement is true

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T053 Run every command of [quickstart.md](./quickstart.md) step 7 on `main` after pull request 5 and record the results against SC-001 to SC-008 in `verification.md`
- [X] T054 Compare the GitHub run "End-to-end and accessibility" of pull request 5 with `docs/known-e2e-failures.md`. Correct the list if it differs
- [X] T055 Mark the spec as implemented in `specs/004-adopt-design-system-release/spec.md` and tick the tasks done here, in a last small pull request with the owner's go-ahead

---

## Dependencies & Execution Order

- **Setup (T001 to T005)**: first. T005 needs T002 and T004.
- **Pull request 1 (T006 to T010)**: before any change to the check (FR-021).
- **Pull request 2 (T011 to T023)**: after pull request 1 is merged. T013 before T014 (same block). T015 before T016 and T017. T019 after T018 (same file).
- **Pull request 3 (T024 to T029)**: after pull request 2. Its screenshots must match those of T022.
- **Pull request 4 (T030 to T038)**: after pull request 3. T035 needs T031 and T032.
- **Pull request 5 (T039 to T050)**: after pull request 4. T040 before T042 to T046.
- **User Story 4 (T051, T052)** and **Polish (T053 to T055)**: after pull request 5.

User stories depend on each other only through `globals.css`: every later pull request builds on the layer and the tokens of pull request 2.

## Parallel Opportunities

- T006 and T008 (different files).
- In pull request 2: T018 and T020 next to the work on `globals.css` and the new script.
- In pull request 4: T033 next to T031 and T032.
- In pull request 5: T041 and T046 next to the work on `globals.css`.

```text
# Pull request 2, side by side:
T018  scripts/verify-design-system.mjs
T020  PROMOTE.md
T013 → T014  apps/web/app/globals.css
T015 → T016 → T017  scripts/verify-design.mjs, scripts/tests/, ci.yml
```

## Implementation Strategy

- **MVP**: pull requests 1 and 2. The design system is current, and its checker guards every later change.
- **Then**: pull request 3 makes the style check green, pull request 4 makes the 30 contrast runs pass, and pull request 5 makes the app look like the design.
- Each pull request is useful alone. If work stops after any of them, `main` is better than before and nothing is half done.

---

## Phase 8: Convergence

Found by T052 on `main` after pull request 5 (verification.md, "T052"). Before T051 and T055 are closed, in the same last pull request. No change to the app itself.

- [X] T056 CRITICAL: Add `row__s` to the class list in `scripts/verify-design-system.mjs` and in `packages/ui/tests/design-system-contract.test.ts`, and change the expected number from 16 to 17. _(test first)_: change the expected number first and see that test fail with 16. Then run `pnpm verify:design-system`, `pnpm test:unit`, `pnpm lint:code` and `pnpm format`, and record the results and SC-008 in `verification.md` per Constitution V, FR-012, SC-008 (partial)
- [X] T057 Correct the outdated statements in `PROMOTE.md`, finding 2 of T052: 17 classes with `.row__s`, `Table` 2 uses, `Select` 13 uses, `.card` on 2 screens, `.dash-header` also on the monthly plan. Then repeat the comparison of T052 for these statements, record it in `verification.md` and tick T052 per US4/AC1, Constitution "Currency of documentation" (contradicts)

---

## Phase 9: Convergence

Found on `004-closing` after Phase 8. Before T055, in the same last pull request. One visible change: the "∼ geglättet" badge becomes darker, as the spec announces for secondary text.

- [X] T058 CRITICAL: Make the "∼ geglättet" badge of the monthly plan readable: remove `opacity: 0.75` from `.pl-row__smoothed` in `apps/web/app/globals.css` (3.89:1 on white and 3.62:1 on grey today, 7.21:1 and 6.38:1 without it). _(test first)_: in `apps/web/tests/e2e/feature-003-plan.spec.ts`, add an axe scan of the smoothed view with a quarterly commitment in a month in which it is not due, wait until the badge is visible, and see the scan fail with a contrast violation on `.pl-row__smoothed` at both sizes. Then make the change, run the full end-to-end tests (expected: only the 11 phone-layout runs fail), `pnpm lint:styles`, `pnpm lint:code`, `pnpm format`, `pnpm typecheck` and `pnpm verify:design`, show the owner the badge before and after, and record the results in `verification.md`, where the finding of T034 is called "not in the specification" although FR-013 covers all text, per Constitution IV, FR-013, US2/AC2 (partial)
