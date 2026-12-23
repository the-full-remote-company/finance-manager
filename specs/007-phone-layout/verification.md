# Verification: Phone Layout

Recorded results. All data is made up. Nothing was done with the database `finance` or the server
on port 3000.

## Baseline (T003, T004)

Taken on 2026-12-19 from the feature branch. Its app code is the same as `main`.

**Images (T002, T003)**: 48 images, 12 pages at 390, 768, 1024 and 1280 pixels. Two comparisons
without any change found no difference. The first attempt did find one: the order of the categories
on the dashboard and in the plan changed between two runs. The cause is in the app, see "Findings
outside the spec", 1. The images therefore sort the answers of the server by name.

**`pnpm verify`, part by part**:

| Part | Result |
|---|---|
| `typecheck`, `format`, `verify:image-pins`, `test:unit`, `test:integration`, `test:isolation`, `verify:design`, `verify:design-system`, `openapi:check`, `build` | pass |
| `lint` | passes without a build in the folder. After `pnpm build`, the boundary check reports 4 errors in generated files, see "Findings outside the spec", 2 |
| `test:e2e` | 12 failed runs: the 11 of `docs/known-e2e-failures.md`, and one that fails only sometimes |

The 11 expected ones, the same as in the last CI run on `main`:

- phone: `feature-003-commitments` (income, expenses, transfer destination), `feature-003-plan` (lines, axe scan with data), `us2-capture` (every field, under 60 seconds), `us3-dashboard` (scroll position), `us7-contracts` (deadline and description, date format)
- computer: `us3-dashboard` (scroll position)

The twelfth: `us3-offline.spec.ts`, "a save attempt offline fails immediately with an explanation,
and the input is kept", at phone size. Repeated 15 times on the unchanged app, it failed 3 times at
phone size and never at computer size. It is not in the CI run above. See "Findings outside the
spec", 3.

## Layout faults before the change (T007)

`feature-007-layout.spec.ts` on the unchanged app, all 12 pages. Number of faults per check:

| Page | 320 | 360 | 390 | 768 | Texts missing at 390 |
|---|---|---|---|---|---|
| Sign in, registration, confirmation | 0 | 0 | 0 | 0 | 0 |
| Dashboard | 53 | 50 | 50 | 17 | 15 |
| Monthly plan | 63 | 65 | 64 | 21 | 17 |
| Commitments | 111 | 114 | 113 | 38 | 40 |
| New commitment | 19 | 12 | 11 | 9 | 0 |
| Opened commitment | 39 | 28 | 20 | 9 | 2 |
| Transfers | 42 | 37 | 34 | 12 | 2 |
| Accounts | 36 | 34 | 34 | 13 | 10 |
| Categories | 43 | 41 | 41 | 13 | 15 |
| Data management | 17 | 14 | 12 | 9 | 0 |

The messages name the intended reasons, for example "`cat-row__name` "Berufsunfähigkeitsversicherung"
is shortened to 0 pixels", "`month-nav__btn` "›" reaches from 467 to 473, but the screen ends at
390", "`app-sidebar__link` "Dashboard" is 207 by 38", "`h1` "Neue Verpflichtung" takes 2 lines".

Accounts and categories accept names of at most 120 letters, not 200. The test data uses 120 there.

## Pull request 1: the menu (T008 to T021)

### Tests seen to fail first

| Test | Result on the unchanged app |
|---|---|
| `feature-007-navigation` (T008), 15 tests at four sizes and one at 1280 pixels | 53 of 61 runs failed at phone size. Reasons: the side navigation is always visible, "Abmelden" is visible without a menu, no name in the top bar, the title is visible in the page, the content is not `inert`, no link back, the page starts 44 pixels lower because of "Zum Inhalt springen", the targets are 26 to 38 pixels high, the plan has no title |
| `pages.test.ts` (T009), against a list without entries | 10 of 11 failed: no name and no marked entry |

Two kinds of tests passed before as well, because they guard something that the change could break:
the accessibility scan, and "the top bar does not cover what has the focus". The second one was
checked the other way round: without the space kept for the bar, it fails ("commitment-end-date is
covered").

### Results

| Check | Result |
|---|---|
| `feature-007-navigation`, `feature-007-layout` | all pass at phone and computer size |
| Pages in `feature-007-layout` | the three public ones, new commitment, data management |
| `typecheck`, `format`, `lint:styles`, ESLint, `verify:image-pins`, `test:unit`, `test:integration`, `test:isolation`, `verify:design`, `verify:design-system` | pass |
| Boundary check without the generated files | 0 errors |
| Images at 1024 and 1280 pixels against `before` (T020, SC-009) | no difference on any of the 12 pages |
| Known failures that pass now | 4: `feature-003-plan` (lines, axe scan with data), `us3-dashboard` (scroll position, both sizes). 7 are left, all in the commitment list at phone size |

**End-to-end tests (T019)**: three complete runs at both sizes. They
failed in the 7 known runs and in these:

- `feature-006-commitment-list`, "at 768 pixels the new lines do not stretch the row", at both
  sizes, every time. It passed before. Replaced since then, see below.
- `us3-offline`, "a save attempt offline ...", now and then, as before the change ("Findings outside
  the spec", 3).
- `feature-005-amount-entry`, "new commitment: readable amounts", once at computer size in the second
  run: the entry "Beispiel 15" was not in the list after 5 seconds. It passed in the third run and in
  16 repetitions. The cause was not found.

**A test of feature 006 replaced (FR-028)**: "the new lines do not stretch the row" limited the
height of an entry to 150 pixels "until the phone layout is repaired". At 768 pixels this pull
request repairs it: the name column has room, the description of 5 sentences is shown completely
(FR-006), and the entry is 221 pixels high. `tasks.md` planned the replacement for pull request 2
(T035). The owner decided on 2026-12-19 to replace the part for 768 pixels now. The new test, "at
768 pixels the complete description is readable", checks that description, deadline, name, amount
and link are visible and not cut off, and that no word is broken over two lines. Seen to fail at
412 pixels, where the text is still hidden. The old test stays for 375 and 412 pixels.

**Fourth complete run**, with the replaced test, on 2026-12-19: phone 7 failed (the 7 known), 211
passed; computer 1 failed, 213 passed, 4 skipped. `typecheck`, `format` and `openapi:check` pass, `lint`
only reports the 4 errors in generated files ("Findings outside the spec", 2). The failure is new in
these runs: `us2-capture`, "an account, a category and a monthly expense persist with every field
intact". See the next section.

One test needed the menu although the contract does not list it: `feature-006-selected-month`,
"leaving the page while a month is loading causes no error". It goes through the navigation. Only
the line that opens the menu was added (FR-028).

### A new commitment waits for its choices (T058, T059, FR-032, SC-010)

**The fault**, older than this pull request: the button "Verpflichtung anlegen" could be pressed before
accounts and categories were loaded. The category was empty, the server answered with 500, and the
page said "Etwas ist schiefgelaufen". The database log holds the same error from 2026-10-11. The
owner decided on 2026-12-21 to repair it here.

**Tests seen to fail first**: `feature-007-new-commitment`, 3 tests at both sizes, 6 of 6 runs failed.
The button said "Verpflichtung anlegen" instead of "Wird geladen …", and there was no message when
loading failed or the connection was missing. After the repair, 6 of 6 pass.

**Under load**, `us2-capture` "every field" at computer size, two times 5 workers:

| App | Failed |
|---|---|
| `main` | 22 of 160 |
| This branch before the repair | 30 of 160. The difference to `main` can be chance |
| This branch after the repair | 0 of 160, and no empty category in the database log |

The one failure of `feature-005-amount-entry` in the second complete run fits this fault too: the
database log has two such errors during that run. That is not proven, because the test never failed
in the runs under load, neither before nor after the repair.

**Everything again after the repair**, on 2026-12-21: `typecheck`, `format`, `verify:image-pins`,
`test:unit`, `test:integration`, `test:isolation`, `verify:design`, `verify:design-system`,
`openapi:check` and the build of the web app pass. `lint` only reports the 4 errors in generated files
("Findings outside the spec", 2). The images at 1024 and 1280 pixels show no difference to `before`
on any of the 12 pages. End-to-end: phone 8 failed, 213 passed; computer 1 failed, 216 passed, 4
skipped. These are the 7 known runs, and at both sizes `us3-offline`, "a save attempt offline ..."
("Findings outside the spec", 3).

### On GitHub

First run of pull request 1: 8 failed, 430 passed, 4 skipped. Every other
check passes. 7 are the known runs. The eighth was a test of this feature, "navigation at 390 x 844: the
page behind the open menu stays where it was", with 194 instead of 195 pixels.

The app was right, the test was weak. It scrolled to the very end of the page before all typefaces had
arrived (seen in the recording of the run). One pixel less height then moves the page. That the late
typeface is the reason is likely but not proven: on a Mac the height stays the same. At the end of the
page, the test also could not notice a page that scrolls. It now waits for the complete page and starts
halfway. Proof, with the two rules that hold the page switched off: the old test failed at 1 of 4 sizes,
the new one at 3. At the fourth, a phone held sideways, the menu itself scrolls first. With the rules, it
passed 200 of 200 times.

### By hand (T021)

**Keyboard**, at 390 pixels, on the dashboard and in the commitment list: passed on 2026-12-19, in
Chromium, with key presses only. Tab goes to "Zum Inhalt springen", then "Menü". Enter opens the
menu. Tab goes through the seven pages and "Abmelden" in this order. Escape closes it, and the focus
is on "Menü" again. After choosing a page the focus is on "Menü", and the next Tab is in the page.
"Bearbeiten" opens the commitment, and the first Tab there is "‹ Verpflichtungen", which leads back.

**What a screen reader is given**, read from the accessibility tree of Chromium: "Menü", collapsed
or expanded. While the menu is open, only the button, the navigation and "Zum Inhalt springen"
exist, and nothing of the covered page.

**VoiceOver**: done by the owner before pull request 1 was merged. Asked on 2026-12-21 whether the menu
read correctly, the owner answered: "Yes, it read correctly". This covers the menu only.

## Pull request 2: the month and the commitment list (T023 to T041)

Started on 2026-12-21 from the merged `main`. The app gave the branch the name
`claude/007-phone-months-98666e` (T023).

### Starting point

- 48 new images of the unchanged app. A comparison without any change found no difference.
- Complete end-to-end run on the unchanged app: phone 8 failed, 213 passed; computer 2 failed, 215
  passed, 4 skipped. These are the 7 known runs, `us3-offline` "a save attempt offline ..." at both sizes
  ("Findings outside the spec", 3), and one new one ("Findings outside the spec", 7).

### Tests seen to fail first

| Test | Result on the unchanged app |
|---|---|
| `feature-007-layout` (T024, T033): dashboard, plan in both views, commitments | 4 of 4 failed. Faults at 320 / 360 / 390 / 768 pixels: dashboard 18 / 17 / 17 / 3, plan 29 / 28 / 28 / 7, plan "Geglättet" 31 / 31 / 31 / 7, commitments 77 / 75 / 75 / 7. Names without any width, amounts and arrows outside the screen |
| `feature-007-months` (T025), 23 tests | 16 failed: "Verfügbar" is outside the screen and not first, no amount stands below its name, the right arrow ends at 288 instead of 374 pixels, the month is outside the screen after scrolling |
| `name.test.tsx` (T026), against a component that shows nothing | 3 of 3 failed: the name is missing |
| `feature-007-names` (T027), 7 tests | 7 failed: no button for a name that is cut off |
| `feature-007-commitments` (T034), 11 tests | 9 failed: the name is not alone on the first line, no "›", the link is called "Bearbeiten", the complete name is not above the form |

What passed before as well guards something that the change could break. Three tests were also checked
the other way round, with the rule that they protect broken: "scrolls away on a screen 400 pixels
high" and "the month does not cover what has the focus" failed as they should. "Lies under the open
menu" did not notice the fault. It now compares what is drawn, and then failed on all three pages.

### Results

| Check | Result |
|---|---|
| `typecheck`, `format`, `lint:styles`, ESLint, `verify:image-pins`, `test:unit` (353), `test:integration` (264), `test:isolation` (61), `verify:design`, `verify:design-system`, `openapi:check`, dependency scan, build of the web app | pass |
| Boundary check | only the 4 errors in generated files ("Findings outside the spec", 2) |
| Images at 1024 and 1280 pixels against `before` (T040, SC-009) | no difference on any of the 12 pages |
| End-to-end, complete (T039) | phone 266 passed, 0 failed. Computer 261 passed, 4 skipped, 1 failed: `us3-offline` "a save attempt offline ..." ("Findings outside the spec", 3) |
| The 7 known failures (SC-008) | all pass. 0 of the 11 are left |

`pnpm verify` was run part by part: the complete command tests whatever answers on port 3000, and that
server belongs to the owner.

**Changed checks.** The two tests of feature 006 for 375 and 412 pixels are replaced as planned (T035):
the test for 768 pixels now runs at all three widths. The helper in `layout.ts` got two changes: it
knows the accounts in the commitment list, and it does not press names behind the open menu, which
must not be reachable (FR-014). No other existing test was touched.

### On GitHub

First run of pull request 2: 4 failed, 524 passed, 4 skipped. Every other
check passes. The four are one new test of this feature, "shows income and expenses side by side if both
fit", for the dashboard and the plan, at both sizes. There the cards stood below each other.

The app was right, the test had picked a borderline amount. Measured on a Mac at 390 pixels: the card with
`1.200,00 €` needs 172.9 pixels and gets 173. On Linux it does not fit, most likely because the typeface is
drawn slightly wider there (not measured). The test now uses 412 pixels, where a card gets 184. That the two
cards stand below each other with seven digits is checked at 412 pixels too, which is stricter than at 390.

Repeated 10 times for each page and size, it passed 40 of 40 times. After taking over `main` with feature 008
(2026-12-22), the complete end-to-end run on a Mac gave the same as before: phone 266 passed, computer 261
passed, 4 skipped, 1 failed (`us3-offline`, "Findings outside the spec", 3).

### How some rules were built

- **Percentage or mark and amount** have a common wrapper (`.line-end`), so they move to the next line
  together. From 768 pixels on, the utility `md:contents` makes it have no effect. The images prove it.
- **The three cards on a tablet** look as on a computer. Only if an amount needs more room, its card
  takes the next line. Without this, `-10.000.308,39 €` was cut off at 768 pixels.
- **The mark "Frist endet bald"** is beside the deadline on a tablet too, because FR-019 is not limited
  to a phone.
- **The accounts of a commitment** each have a line of their own below 1024 pixels. Two names of 30
  letters do not fit beside each other. The text holds a line break, which a computer shows as a space.
- **The name in the link of an entry** ("Miete Bearbeiten") comes from the style rule for phones. A
  second copy of the name in the page made existing tests ambiguous, also at computer size.

### By hand (T041)

**Keyboard**, at 390 pixels, in Chromium, with key presses only: passed on 2026-12-21. In the plan, Tab
goes from "Geglättet" to the first shortened name. Names that fit are no stops. Enter shows the name
completely, the space key closes it again, and the focus stays on it. In the commitment list, Tab goes
from "Neue Verpflichtung" to the first entry, with a frame around the whole entry. Enter opens the
commitment. The first Tab there is "‹ Verpflichtungen", and Enter leads back to the list.

**What a screen reader is given**, read from the accessibility tree of Chromium: a shortened name is a
button with the complete name, all 200 letters, collapsed or expanded. An entry of the list is one link,
"Berufsunfähigkeitsversicherung Bearbeiten".

**VoiceOver** for `Name` and the commitment list: done by the owner on 2026-12-22, in the words "Alles
läuft. Voice Check ist done." No details were reported.

### Merged (T042)

The owner merged pull request 2 on 2026-12-22. Last run on GitHub before that: all 12 checks pass. End-to-end: 528 passed, 4 skipped, 0 failed.

## Pull request 3: the remaining pages (T043 to T057)

Started on 2026-12-22 from the merged `main`. The app gave the branch the name
`claude/007-phone-remaining-e609cf` (T043).

### Starting point

48 new images of the unchanged app. A comparison without any change found no difference.

### Tests seen to fail first

| Test | Result on the unchanged app |
|---|---|
| `table.test.tsx` (T046), explicit roles | 1 of 1 failed: the roles are missing |
| `feature-007-layout` (T044): opened commitment, transfers, accounts, categories | 4 of 4 failed. For example, the date "1.10.2026" is as wide as 29 to 101 and ends at 45, a title takes 4 lines, "Umbenennen" and "Löschen" are missing on a phone. The 9 other tests passed, as they should |
| `feature-007-remaining` (T045), 33 tests in the first version | 27 failed, 6 passed |

**Not every one of the 27 is a proof.** At least three failed because of mistakes in the tests: renaming
and deleting an account and a category, and removing an amount. They were corrected afterwards and pass.
So they were never seen to fail because of the app. They check that the functions still work, not the
layout. The layout around them has tests of its own.

**The 6 that passed before as well** guard something that the change could break: turning a tablet with an
open dialog, the distance of the delete button on an opened commitment, pages without data, and a month
that is not available offline (3). They were checked the other way round, in a build with the rules broken
on purpose. All failed as they should. That build was thrown away.

**Found by the tests while building, and repaired**: the field in the dialog "Umbenennen" was too narrow
for 30 letters. "Löschen" touched its neighbour in the tables, and so did the button that deletes the user
account. A long source account in the transfers was cut off and could not be opened. With text of
200 %, amounts on the dashboard and in the plan left the screen, and rhythm and amount overlapped in the
commitment list.

### Results

On 2026-12-22, with the finished code.

| Check | Result |
|---|---|
| `typecheck`, `format`, `lint:styles`, ESLint, `verify:image-pins`, `test:unit` (354), `test:integration` (264), `test:isolation` (61), `verify:design`, `verify:design-system`, `openapi:check`, dependency scan, build of the web app | pass |
| Boundary check | only the 4 errors in generated files ("Findings outside the spec", 2). Without these files 0 |
| End-to-end, complete (T052) | phone 303 passed, 0 failed. Computer 299 passed, 4 skipped, 0 failed |
| Images at 1024 and 1280 pixels against `main` before this pull request | no difference on any of the 12 pages |
| Images at 1024 and 1280 pixels against `before`, taken before pull request 1 (T053, SC-009) | no difference on any of the 12 pages |
| Images at 390 and 768 pixels against `main` before this pull request | only the intended pages differ: opened commitment (390 only), transfers, accounts, categories, data management |

`pnpm verify` was run part by part, for the same reason as in pull request 2.

**Widths in between.** The tests use 320, 360, 390 and 768 pixels. SC-001 speaks of any width. All 13
views of the 12 pages were therefore also measured once at 33 widths from 320 to 1023 pixels, with the
same checks and the same long names: 0 faults. This was a single run and is not part of the test suite.

**Changed checks.** `layout.ts` knows the source account of a transfer. While a dialog is open, it only
looks at the dialog, because nothing else can be reached. The two checks for `<table>` in
`table.test.tsx` accept attributes, as planned (T046). No existing test was weakened.

### Edge cases (T051)

| Edge case | Checked by |
|---|---|
| Text enlarged to 200 % | `feature-007-remaining`, all pages after signing in at 390, 768 and 1280 pixels: nothing overlaps or disappears |
| Turning a tablet with the menu open | `feature-007-navigation`, "turning a tablet closes the menu and keeps what was typed" |
| Turning a tablet with a dialog open | `feature-007-remaining`, "turning a tablet keeps an open dialog and what was typed" |
| No data yet, and a month that is not available offline, at 320 pixels | `feature-007-remaining` |

With text of 200 %, these things are allowed and do happen: names end with "…" earlier, also the name of
the page in the top bar. The month and fixed titles may take two lines. A field or a list shows
only the beginning of a long name.

The size was set in Chromium with a start option. Safari and the text size of a phone were not tried.

### How some rules were built

- **Accounts and categories** are still one table. Below 768 pixels each row is stacked. The column titles
  are then only there for screen readers. Because stacking takes the meaning of a table away in some
  browsers, `Table` names its roles explicitly.
- **The actions of an amount** stand below date and amount on a phone. From 768 pixels on, `md:contents`
  makes the wrapper have no effect.
- **Dialogs** use the whole width of a phone and scroll inside themselves.
- **Below 18rem** there are a few rules that only apply with enlarged text: 18rem are 288 pixels at the
  normal size, and 576 at 200 %.
- **The button that deletes the user account** has more distance below 1024 pixels (FR-023). The task
  list does not name this page, but the requirement covers it.

### By hand (T054)

**Keyboard**, at 390 pixels, in Chromium, with key presses only: passed on 2026-12-22. On accounts and
categories, Tab goes to "Zum Inhalt springen", "Menü", then to "Umbenennen" and "Löschen" of each entry. A
shortened name is a stop too: Enter shows it completely, the space key closes it. Enter on
"Umbenennen" opens the dialog with the focus in the field, then come "Speichern" and "Schließen". Escape
closes it, and the focus is on "Umbenennen" again. On the data page, Tab goes from "Daten
herunterladen" to the password, the confirmation and the delete button. The focus is visible at every stop.

**What a screen reader is given**, read from the accessibility tree of Chromium: a table with its title,
3 column titles, rows and cells. A shortened name is a button with the complete name. Each group of
transfers is named after its destination.

**VoiceOver** on accounts, categories and data management: done by the owner on 2026-12-22. After being
asked for this check and the one on a real phone, the owner answered: "Hab alles geprüft. Sieht alles gut
aus". No details were reported.

### On a real phone (T055)

Done by the owner on 2026-12-22, with the same answer: "Hab alles geprüft. Sieht alles gut aus". The owner
was asked to read the month, change it while scrolled down, add a commitment, find it and turn the phone
sideways, in the browser and installed. Device and browser were not named, and no fault was reported. So
it is not recorded whether this was Safari, or whether the installed app started: the test server had a
self-made certificate, which can prevent that.

### Success criteria (T056)

| Criterion | Result | Proof |
|---|---|---|
| SC-001, nothing cut off | met | `feature-007-layout` on 12 pages at 4 widths, and once at 33 widths |
| SC-002, names up to 30 letters at 360 pixels | met | `feature-007-layout`, "complete name" |
| SC-003, no name and no amount on a second line | met | `feature-007-layout`, "one line". With text of 200 %, fixed titles may wrap |
| SC-004, three figures without scrolling at 390 × 844 | met | `feature-007-months` |
| SC-005, every page with at most 2 taps | met | `feature-007-navigation`, "two taps lead to every page" |
| SC-006, name of the page and month always visible | met | `feature-007-navigation`, `feature-007-months` |
| SC-007, a commitment in under 60 seconds, then found | met | `us2-capture`, at phone size |
| SC-008, known failures | met | 0 of 11 fail, and no other run fails |
| SC-009, computer unchanged | met | images at 1280 pixels, no difference on 12 pages |
| SC-010, no commitment before its choices | met | `feature-007-new-commitment` |

The owner was shown all 12 pages at 390, 768 and 1280 pixels, before and after, on 2026-12-22 (T053).

### Published (T057)

With the owner's go-ahead, the branch was published on 2026-12-22 and pull request 3 opened against
`main`. The results of the checks on GitHub stand in the pull request.

## Findings outside the spec

Reported, not repaired.

1. **No fixed order.** The server returns commitments without a sort order
   (`packages/api/src/routers/dashboard.ts`, `commitments.ts`, `transfers.ts`). The same categories
   can stand in a different order after a reload.
2. **`pnpm lint` after `pnpm build`.** The boundary check also reads `.next/` and `next-env.d.ts`
   and reports 4 errors there. In CI, nothing is built before. `pnpm verify` therefore fails at
   `lint` when the folder holds a build.
3. **A test that fails now and then.** `us3-offline`, "a save attempt offline fails immediately
   ...". It goes offline before the service worker controls the page, and then gets the general
   error text. How often depends on the load of the computer. Old and new app in turn, both sizes
   at the same time, 5 workers each: 17 of 80 runs failed with the old app, 22 of 80 with the new
   one. With 2 workers each: 1 of 60 with the old app, 0 of 60 with the new one.
4. **"Zum Inhalt springen" does not skip anything.** Its target `#main` also contains the top bar
   and the navigation. This is so at every width.
5. **Small contrast gap.** While the mouse is over "Abmelden" in the top bar on a computer, the
   text has 4.14:1 instead of 4.5:1.
6. **No category or no account yet.** Whoever adds a commitment before having a category or an account
   gets "Etwas ist schiefgelaufen. Bitte erneut versuchen.", and trying again never helps. The server
   answers an empty category with 500 instead of a message about the field. Tried on 2026-12-21.
7. **A click before the page has started is lost.** Seen once in the complete run on the unchanged app:
   `feature-005-amount-entry`, "amount from a date: 12,345 ...", at computer size. The test pressed "Konto
   hinzufügen" before the page had started. Nothing was sent, and the account was missing. Repeated 10
   times, it passed 10 times. A user on a slow connection can meet the same.
8. **Very long account names in the commitment list.** FR-003 asked that a shortened name can be read
   completely on the page that the tap opens. For the name of a commitment this is so. The names of its
   accounts stand there in lists that show about 40 letters at 390 pixels. Names of up to
   30 letters are complete, and longer ones can be read completely under "Konten". The owner decided on
   2026-12-22 to leave it as it is. FR-003 now names this limit.
9. **Accounts on a computer, name and note.** From 1024 pixels on, a long name fills its column, and the
   note begins directly behind it, without a gap ("HaushaltMiete"). This was so before and stays, because
   nothing may change there (FR-024). The same is true for the field in the dialog "Umbenennen", which is
   too narrow for a long name on a computer.

## Handover

For whoever works on the layout next. Pull request 3 is the last one of this feature.

**Commands that worked.** A server of your own on port 3100 with `finance_004`, a second one on 3101
with `finance_004_it`, both from the same build, started in `apps/web` with `./node_modules/.bin/next start
-p 3100`. `playwright.config.ts` looks for a server on port 3000, which belongs to the owner. A small
config outside the repository that takes it over and sets `testDir` and `webServer: undefined` avoids
that. `E2E_BASE_URL` decides which server is tested. File names come before `--project=mobile`. A new
worktree needs `pnpm install --frozen-lockfile` first.

| Purpose | Command | Time |
|---|---|---|
| All end-to-end tests | one run per size at the same time, each with its own server and database | about 3 minutes |
| Take images | `SCREENS_TAKE=<label> pnpm exec playwright test --config specs/007-phone-layout/screens/screens.config.ts` | 50 seconds, 16 with one process per width and its own `--output` |
| Compare the computer layout | `SCREENS_COMPARE=before ... --project 1024 --project 1280` | 15 seconds |

**Images.** git ignores them. Take new ones from the merged `main` before the first change: they hold
dates near today. For the last comparison of the whole feature (T053), the images of `main` before
pull request 1 are in the shared notes folder of these sessions, under `images-before-main`. They show
December 2026.

**Points for the next steps**

- New places for names belong on the list `NAMES` in `apps/web/tests/support/layout.ts`.
- Accounts and categories accept 120 letters, so a name of 200 is only possible for commitments.
- `verify:design` also reads the tests: no colour values in them.
- Avoid sizes and amounts that only just fit: typefaces are drawn slightly wider on Linux.
