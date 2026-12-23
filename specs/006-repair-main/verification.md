# Verification: Repair `main`

Recorded on 2026-12-17 on one computer, with the separate local databases `finance_006` and
`finance_006_it`. The normal `finance` database was not used. All amounts are examples.

## Before the first change, and after the formatting (T003, T006)

"Before" is the starting commit, whose application code is the same as `main`. "After" is the
formatting commit.

| Check | Before | After the formatting |
|---|---|---|
| Type check | passes | passes |
| ESLint | 1 finding (`dataRights.ts:343`) | the same finding |
| Package boundaries, clean copy | passes | passes |
| Stylelint | 68 findings | **78 findings**, see below |
| Prettier, files of the repository | 22 files | 0 files |
| Container image pins | passes | passes |
| Dependency vulnerabilities | 8 (3 moderate, 3 high, 2 critical) | the same number |
| Unit tests | 309 pass | 309 pass |
| Integration tests | 263 pass | 263 pass |
| Isolation tests | 61 pass | 61 pass |
| Design system contract | 19 pass | 19 pass |
| OpenAPI document | unchanged | unchanged |
| End-to-end runs | 135 pass, 55 fail, 4 skipped | the same result for each of the 194 runs |
| Production build | passes | passes |

Two checks read files that are not in the repository, and therefore look worse on this computer:

- **Prettier** also reads the other worktree under `.claude/worktrees/` (29 files) and exits with an
  error because of it.
- **Package boundaries** reports 6 errors in the working folder, all about `.next/` and
  `next-env.d.ts`. In a clean copy it finds nothing.

### Why Stylelint reports 10 findings more

Prettier writes one-line CSS rules on several lines. Stylelint wants an empty line before such a rule
(`rule-empty-line-before`, from 4 to 18 findings), and no longer objects to several declarations on
one line (from 4 to 0). All other rules report the same numbers. The styles themselves are identical.
The check is red before and after, and stays red until feature 004. Nothing was corrected here,
because T004 allows Prettier only.

## The formatting changes nothing (T005)

Each of the 22 files was compiled with esbuild before and after, without white space and comments,
and the results were compared: **22 identical, 0 different**. One digit changed on purpose in a copy
was detected, so the comparison can fail. The compiler drops types; the type check covers those. The commit
contains exactly the 22 files that the check had listed.

## Failing end-to-end runs before the first change (T003)

The 53 failures known from GitHub also fail here. Two more fail only on this computer, marked with \*.

| Cause | Runs | Where | Solved by |
|---|---|---|---|
| Text contrast. `color-contrast` is the only rule reported | 22 | Accessibility scans: plan and transfers with amounts (desktop), shell, capture, dashboard, rhythm, reserve, transfers without amounts (2 tests), contracts, amount history, data rights (both sizes) | 004 |
| The dashboard has no title "Übersicht" | 6 | `us1-register-confirm`, `us2-resend`, `us4-confirmed-sign-in` | US3 |
| The next page opens before the category is saved | 6 | `feature-003-commitments`: expense (mobile, desktop\*), transfer destination (mobile, desktop\*), accessibility scan (both) | US4, T035 |
| A name is hidden on a phone | 5 | `feature-003-commitments` income, `feature-003-plan` (2 tests), all mobile; `us3-dashboard` scroll position, which sets a phone's width at both sizes | Phone layout |
| The test looks for the old table | 3 | `us2-capture`: every field (both), under 60 seconds (mobile) | US4 |
| Deadline and description are missing in the list | 4 | `us7-contracts`: deadline and description, date format | US3 |
| Next.js adds a second, empty alert | 4 | `us7-contracts` end before start, `us9-data-rights` wrong password | US4 |
| The test finds a different number of "Entfernen" buttons than it expects | 4 | `us8-amount-history`: last month and this month, earlier months unchanged | US4 |
| **The selected month shows the figures of another month** | 1 | `us6-transfers`: two destinations (mobile) | US1 |

The last one is the defect of User Story 1 itself. The recording of the second run shows three
answers less than a millisecond apart: January, December, then November. The page then said "2026-12" above the empty result of
November. At a computer's size the same test got further and stopped at the contrast.

## The wrong month is reproduced first (T009, T010)

`feature-006-selected-month.spec.ts` ran against the unchanged pages: **36 of 36
runs fail** (18 tests, at a phone and a desktop size), and all because figures of another month or
view are on screen. Every month has its own total: 1.200,00 €, 950,00 € and 975,00 €.

| Test | Dashboard and plan | Transfers |
|---|---|---|
| The selected month is loading | figures of the month before are still shown | another month is shown before anything is clicked |
| An older selection answers last | 950,00 € instead of 975,00 € | the same |
| On, and back again | 975,00 € instead of 950,00 € | the same |
| The selected month cannot be loaded | figures of the month before are still shown | the same, or another month before anything is clicked |
| Offline, month not loaded before | figures of the month before are still shown | 950,00 € instead of 1.200,00 € before anything is clicked |
| Quick change of the view | 1.000,00 € (smoothed) while "Kassenwirksam" is selected | has no views |
| A month loaded in advance answers last | not affected | 950,00 € instead of 1.200,00 € |

On the transfers page, several tests already stop at their first line: the page shows a neighbouring
month right after it is opened. The missing notices are therefore only seen after the repair.

## User Story 1 after the repair (T011 to T017)

**Filing rules.** 22 tests in `month-figures.test.ts`. Before the implementation, with today's rule
that the last answer wins, 17 failed on their assertions. Now all pass, including the 6 orders in
which three months can answer (SC-001).

**In the browser.** `feature-006-selected-month.spec.ts` has 33 tests now, and all 66 runs pass.

**Tests that were checked for being able to fail**

- *Scroll position.* The first version also passed without the height rule, because the navigation
  kept the page long enough. It was rewritten with longer pages. Without the rule, the position now
  jumps from 578, 1073 and 625 to 44 on the three pages, and the test fails.
- *Leaving the page.* It only listens from the moment of leaving. Opening a page in this file reports
  an error of its own, because the service worker is blocked there.

**Neighbouring tests.** `us3-dashboard`, `us3-offline` and `us6-transfers` give the same results as
before, with one change: the run of `us6-transfers` that showed the wrong month now finds the right
amounts and stops at the text contrast, like the same test at a computer's size.

## Shortfall and income are reproduced first (T018)

`feature-006-direction.spec.ts` ran against the pages as they were before User Story 2: 12 of 22 runs
fail, at both sizes for the same reasons.

| Test | Expected | Shown |
|---|---|---|
| 900,00 € of expenses, no income (dashboard, plan) | Fehlbetrag -900,00 € | Verfügbar 900,00 € |
| One cent too little (dashboard, plan) | Fehlbetrag -0,01 € | Verfügbar 0,01 € |
| Amounts of an income | Einnahme +3.000,00 € | Betrag -3.000,00 € |
| The same, with a changed direction that is not saved | Einnahme +3.000,00 € | Betrag -3.000,00 € |

The other 10 runs protect what must stay as it is: a surplus, exactly 0,00 € and the amounts of an
expense.

## User Story 2 after the repair (T019 to T023)

- `format-balance.test.ts`: with today's rule, the two negative amounts failed. Now all 4 pass.
- `feature-006-direction.spec.ts`: all 22 runs pass. Accessibility scans of the red card and of the
  amounts of an income find nothing.
- Both files of feature 005 pass unchanged, at both sizes (52 runs).
- Stylelint reports 77 findings instead of 78. The rule for the red card now covers label and amount
  without naming a class that the style check objects to.

## Pull request 2, all checks (T024)

Compared with the results after the formatting:

| Check | Before | Now |
|---|---|---|
| Type check, container image pins, design system contract, OpenAPI document, build | pass | pass |
| ESLint | 1 finding | the same finding (T037) |
| Stylelint | 78 findings | 77 findings |
| Prettier, files of the repository | 0 files | 0 files |
| Dependency vulnerabilities | 8 | 8 (T038) |
| Unit tests | 309 pass | 335 pass |
| Integration and isolation tests | 263 and 61 pass | 263 and 61 pass |
| End-to-end runs | 135 pass, 55 fail, 4 skipped | 223 pass, 55 fail, 4 skipped |

- The 88 additional runs are the new tests of this pull request. All pass.
- Each of the 194 earlier runs has the same result as before (SC-007). One of them fails for another
  reason now, see User Story 1.
- Nothing in `packages/` was changed, and no test of an earlier feature (FR-008).

## Tried in the running app (T025)

By the assistant on 2026-12-17, in Chromium at a computer's size, with months that take 4 seconds to
answer: the shortfall and its red label, the loading line, a month that cannot be loaded, the
transfers page while loading, and the history of an income. Everything looked as described in the
contract.

By the owner on 2026-12-17, with VoiceOver in the same running app: the loading message and the
message for a month that cannot be loaded are read out (SC-002).

## Deadline, description and title are missing first (T028)

On the unchanged pages, 18 runs fail because an element is missing:

| File | Runs | Missing |
|---|---|---|
| `feature-006-commitment-list.spec.ts` (new) | 8 of 10 | the description (2,000 characters, and one with a very long word), the deadline (far away, and west of Greenwich) |
| `us7-contracts.spec.ts` | 4 | the deadline in the list |
| `us1-register-confirm`, `us2-resend`, `us4-confirmed-sign-in` | 6 | the title "Übersicht" |

The other 2 new runs protect a row without deadline and description.

## User Story 3 (T029 to T031)

**Found while looking at the pages:** at a phone's width the new lines ran down the page one letter
per line, because the column for the name has no width there. With a description of 360 characters
the row was 5,683 pixels tall at 375 and 412 pixels, and 782 at 768. The tests had used a computer's
width only. Three tests at these widths were added, failed, and pass since the lines stay on one
line where there is no room. On a phone they are invisible, as the specification says, and complete
for screen readers.

Compared with pull request 2:

| Check | Before | Now |
|---|---|---|
| Unit, integration and isolation tests | 335, 263 and 61 pass | the same |
| ESLint, Stylelint, vulnerabilities | 1, 77 and 8 findings | the same |
| Type check, container image pins, design system contract, OpenAPI document, build | pass | pass |
| End-to-end runs | 223 pass, 55 fail, 4 skipped | 244 pass, 50 fail, 4 skipped |

- All 16 new runs pass. 5 earlier failures are gone: `us2-resend` and `us4-confirmed-sign-in` at both
  sizes, and the German date in `us7-contracts` at a computer's size. No run got worse (SC-007).
- The scans report the same rule at the same places as before, none at the new lines (FR-011).
- Of the 10 runs named in T028, 5 still fail: 3 because of contrast (`us1-register-confirm` at both
  sizes, the list in `us7-contracts` at a computer's size) and 2 because of the phone layout
  (`us7-contracts`). Besides these, `us7-contracts` has 2 runs that stop at the contrast and 2 that
  look for an old message. T034 repairs the latter.

Looked at by the assistant on 2026-12-17, in Chromium at a computer's and a phone's size.

## Tests that looked for old screens (T034, T035)

| File | Checked before | Checks now |
|---|---|---|
| `us2-capture` | a table row with "Miete" and cells for category, account and "Monatlich" | the row in the card titled "Wohnen", with name, account and "monatl." |
| `us2-capture`, 60 seconds | a table cell "Miete" | the name "Miete" in a row of the list |
| `us7-contracts` | the only alert contains the message about the end date | the alert of the form contains it. Next.js adds an empty second one |
| `us8-amount-history`, month | the text "2026-12" somewhere | the month label reads exactly "Dezember 2026" |
| `us8-amount-history`, amount | the amount somewhere on the page | the amount in the row of the category |
| `us8-amount-history`, other month | the amount of the other month is not visible | it is not on the page at all |
| `us8-amount-history`, input | the last amount field of the page, which belongs to another section today | the amount field of the history |
| `us9-data-rights` | the only alert contains "Falsches Passwort" | the alert of the form contains it |

`us6-transfers` and `feature-003-commitments` only wait until an account or category is saved. No
check was removed. The changes come from the existing repair, after the check in research R10. The
month label is formatted in UTC in addition.

Every run of these six files that still fails stops at the text contrast or at the names that are
invisible on a phone.

## Code check and packages (T036 to T039)

- The new test for the password limit passes before and after the correction of the declared type:
  after 10 wrong passwords the correct one is refused too, and the workspace still exists.
- ESLint reports 0 findings. No rule was switched off.
- The scan reports 0 vulnerabilities at the unchanged threshold (before: 8). cross-spawn 7.1.2 is 18
  days old, minimatch 11.0.10 is 17, semver 7.8.6 is 45, and vite 8.3.8 is 36.
- All other changes in the lockfile belong to vite. The update first brought postcss 8.5.35, which
  was 6 days old. It was replaced by 8.5.34 (20 days), because of ADR 0012.
- The service worker stores the same 40 files before and after. The app was built, started and
  opened.

## One error at a time (T043)

In a clean copy, with one deliberate error each. The style check is red in every row because of its
77 known findings.

| Error | Type check | Code check | Formatting | Container image pins |
|---|---|---|---|---|
| none | pass | pass | pass | pass |
| a text assigned to a number | **fail** | pass | pass | pass |
| a forbidden `any` | pass | **fail** | pass | pass |
| spaces and a missing semicolon in a code file | pass | pass | **fail** | pass |
| a container image without its fixed version | pass | pass | pass | **fail** |

Markdown files are not part of the formatting check, as `.prettierignore` explains.

## The finished branch (T042)

Compared with the baseline (T003) and with pull request 3:

| Check | Baseline | Pull request 3 | Now |
|---|---|---|---|
| Type check, container image pins, design system contract, OpenAPI document, build | pass | pass | pass |
| Code check (ESLint and package boundaries) | 1 finding | 1 finding | 0 (SC-005) |
| Style check | 68 findings | 77 | 77, until 004 |
| Formatting, files of the repository | 22 files | 0 | 0 (SC-005) |
| Dependency vulnerabilities | 8 | 8 | 0 (SC-004) |
| Unit tests | 309 pass | 335 | 335 |
| Integration and isolation tests | 263 and 61 pass | 263 and 61 | 264 and 61 |
| End-to-end runs | 135 pass, 55 fail | 244 pass, 50 fail | 253 pass, 41 fail (SC-006) |

- The package boundaries report 0 in a clean copy. In this folder they also read the build output in
  `.next/`, which is not part of the repository, as in the baseline.
- No run that passed before fails now. 9 earlier failures are gone: the tests of T034 and T035.
- Each of the 41 failures was examined: 30 stop at the text contrast, 11 at the names that are
  invisible at a phone's width. One of them, the scroll test of `us3-dashboard`, runs at a
  computer's size but sets a phone's width itself. None fails for another reason. They are listed in
  `docs/known-e2e-failures.md` (T044).
