# Verification: Store Typed Amounts Exactly as Meant

Recorded on 2026-12-17 on one computer, with separate local databases. All amounts are examples
from the specification. Story 2 is recorded below.

## Before the first change (T003)

Starting point: the feature branch, whose application code is the same as `main`.

| Check | Before | After Story 1 |
|---|---|---|
| Type check | passes | passes |
| ESLint | 1 finding (`dataRights.ts:343`) | the same finding |
| Package boundaries | 3 errors, all in generated files | 6 errors, all in generated files |
| Stylelint | 68 findings in `globals.css` | the same number |
| Prettier | fails | fails, one file fewer |
| Unit tests | 218 pass | 309 pass |
| Integration tests | 248 pass | 256 pass |
| Isolation tests | 61 pass | 61 pass |
| Design system contract | passes, 17 classes | passes, 18 classes |
| OpenAPI document | unchanged | unchanged |
| End-to-end tests | 77 pass, 61 fail, 4 skipped | 113 pass, 55 fail, 4 skipped |

Package boundaries: the errors come from `next-env.d.ts` and from build output in `.next/`, which
are not in the repository. The production build added more of it.

**End-to-end tests in detail**

- All 30 new tests pass (15 tests, at a phone and a desktop size).
- No test that passed before fails now.
- 6 further runs pass now, but **not because of this feature**. The first run used the cookie name
  from the local `.env.local`, the second one the name that CI uses.
- 55 runs still fail, as they did before. Causes seen: text contrast, headings and lists that the
  tests look for but the screens no longer have, and the phone layout. They belong to the repair of
  `main` and to feature 004.
- Two tests in `us8-amount-history.spec.ts` still fail with a different message. They fill the last
  amount field on the page, which is the one for a single month, and then press "Betrag hinzufügen".
  Before, that button stayed disabled. Now the empty amount is refused.

## The tests failed for the intended reason

**End to end (T005)**, against unchanged application code, 12 of 12 runs:

| Entered | Expected | Stored |
|---|---|---|
| `3.000,00` | 3.000,00 € | 3,00 € |
| `3.000` | 3.000,00 € | 3,00 € |
| `3.456,78` | 3.456,78 € | 3,46 € |
| `1 000,00` | 1.000,00 € | 1,00 € |
| `12,345` | nothing | 12,35 € |
| `12abc` | nothing | 12,00 € |

**Reading rule (T006)**: 69 tests failed in their comparison, for example
`expected 'unreadable' to be 300000n`.

**Upper limit (T008)**: 5 tests failed, because the server stored an amount one cent above the
limit.

## Success criteria

| Criterion | Result |
|---|---|
| SC-001, three forms | Every example of FR-002 to FR-006 gives the stated result in each form, and since Story 2 in the edit dialog. |
| SC-002 | In every accepted example, the stored amount equals the field's text when saving. |
| SC-003 | More than 1,000 amounts from 0,00 € to 999.999.999,99 € were read back exactly, pasted and typed. |
| SC-004 | Editing the only amount works, the time was not measured (T029 skipped). |
| SC-005 | No new serious or critical violation, see below. None in the edit dialog. |

Coverage of `packages/core/src/money`: 100% of lines, 98.6% of branches.

## Accessibility of the changed screens

Both versions were scanned with the same script at both sizes, the new one also with a refused
amount.

| Screen | Before | After | After, with a refused amount |
|---|---|---|---|
| `/commitments/new` | contrast in side bar and top bar | the same two | the same two |
| `/commitments/[id]` | contrast in side bar and top bar | the same two | the same two |

The amount fields on the detail page are 44 pixels high.

## Story 2, first complete run

The editing worked, but the run showed three problems (see below). They are corrected since.

| Check | After Story 1 | Story 2 |
|---|---|---|
| Type check, isolation, design system contract, OpenAPI | pass | pass |
| ESLint, Stylelint, Prettier, package boundaries | findings from before | the same findings |
| Unit tests | 309 pass | 309 pass |
| Integration tests | 256 pass | 261 pass |
| End-to-end tests | 113 pass, 55 fail, 4 skipped | 129 pass, 59 fail, 4 skipped |

No test that passed after Story 1 fails now. Of the 20 new end-to-end runs (10 tests, two sizes),
16 pass and 4 fail.

**The tests failed first for the intended reason (T021)**: all 9 tests that existed then failed at
1280 pixels width, because there was no edit button. The tenth was split off later, to keep the size
of the buttons apart from the accessibility scan. The tests of `amounts.update` (T020) passed at
once, as expected.

**Problems found**

1. **Entries can swap places after editing.** `commitments.get` reads the amounts without a sort
   order, and the database may return a changed row last. The scenario that edits the earlier
   amount failed at both sizes in the complete run, and passed in 10 of 10 runs on its own. The
   stored figures were right. Calculations are not affected, because they pick the latest amount
   that applies, whatever the order.
2. **The close button of the dialog is 43.6 pixels wide instead of 44.** It belongs to the shared
   `Modal`, so the dialogs for accounts and categories have it too.
3. **On a phone the edit button cannot be seen.** At the phone size the list is 156 pixels wide and
   its content 387, and the rest is cut off. Before this feature, "Entfernen" was already cut off.
   The end-to-end tests do not notice it, because the test browser scrolls inside the list by
   itself. In a trial where the rows may wrap, both buttons were fully visible.

The scan of the dialog found no serious or critical violation, also with a refused amount.

## Story 2 after the corrections (T032 to T034)

Complete run, compared with Story 1:

| Check | After Story 1 | Story 2, corrected |
|---|---|---|
| Type check, isolation, design system contract, OpenAPI | pass | pass |
| ESLint, Stylelint, Prettier, package boundaries | findings from before | the same findings |
| Unit tests | 309 pass | 309 pass |
| Integration tests | 256 pass | 263 pass |
| End-to-end tests | 113 pass, 55 fail, 4 skipped | 134 pass, 56 fail, 4 skipped |

- **The new tests failed before the corrections**: both order tests, the visibility test at the phone
  size (button ends at 494 pixels, list at 388), and the size test at both sizes (43.6 pixels).
- **No test that passed after Story 1 fails now.**
- **One new run failed**: the offline test at the phone size. The dialog behaved as intended. The
  app reloads an open page when the connection returns, and that interrupted the test's own
  navigation. The failure could not be repeated in 50 further runs. Since then,
  the test looks at the stored amount in a second page, so that the two cannot meet.
- After that change, which touches only the test, all 26 tests of the feature passed three times at
  both sizes (156 runs). The complete run was not repeated.

**Found, not part of this feature**: the transfers page sometimes shows the figures of a
neighbouring month under the selected month. It loads the months before and after in advance and
shows whichever answer comes last. The code is from feature 001 and unchanged here. A repair exists
in the uncommitted work on `claude/cranky-colden-07ba29` and belongs to the repair of `main`.

## Checked by the owner (T030)

On 2026-12-17 the owner went through the edit dialog and the refused amount `3.000`, once with the
keyboard only and once with VoiceOver, and reported that both worked as described: opening the
dialog, refusing the amount with its message, Escape, and saving a valid amount.

## Not checked

The owner decided on 2026-12-17 to skip the test on a real phone (T029). Therefore:

- The feature was tested at a phone size in a test browser, but not on a real phone.
- The time for SC-004 (under 30 seconds) was not measured by hand.

The owner has confirmed that the feature works. The test on a phone can follow with the
specification for the phone layout.
