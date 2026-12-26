# Verification: Design Foundation

Recorded results, one part per phase. The database `finance` was not used.

## Baseline

`main` at `3659aa4`, 2026-12-23, before the first change of phase 1.

| Tests | Result |
|---|---|
| End-to-end, phone and computer | 604 pass, 4 skipped, 0 fail |
| Images and amounts (`screens/`), taken twice | All 12 pages at 390, 768 and 1280 pixels. The amounts of both runs are equal, and equal at the three widths |

`main` at `4f7eb8f`, 2026-12-24, before the first change of phase 2.

| Tests | Result |
|---|---|
| End-to-end, phone and computer | 630 pass, 4 skipped, 0 fail |
| Images and amounts (`screens/`), taken twice | The amounts of both runs are equal |

`main` at `105a1c4`, 2026-12-25, before the first change of phase 3.

| Tests | Result |
|---|---|
| End-to-end, phone and computer | 660 pass, 4 skipped, 0 fail |
| Images and amounts (`screens/`), taken once | Same script and data as before |

`main` at `c46b5a5`, 2026-12-25, before the first change of phase 4.

| Tests | Result |
|---|---|
| End-to-end, phone and computer | 687 pass, 4 skipped, 1 fail: the unstable test in `docs/known-e2e-failures.md` |
| Images and amounts (`screens/`), taken once | Same script and data as before |

`main` at `457dbe5`, 2026-12-26, before the first change of phase 5.

| Tests | Result |
|---|---|
| End-to-end, phone and computer | 731 pass, 4 skipped, 1 fail: the unstable test in `docs/known-e2e-failures.md` |
| Images and amounts (`screens/`), taken once | Same script and data as before |

## Results

### Phase 1: navigation and basic parts, 2026-12-23

**Seen to fail first** (T003, T004, T006), against `main`:

| Test | Reason |
|---|---|
| `feature-010-navigation`, 12 of 13 fail | Top bar on a computer, no icons, "Dashboard", column scrolls away and does not scroll by itself, the link to the content takes 44 pixels, texts of 11 pixels, border of a field 1.28:1, no card with a border in forced colours. "No accessibility violation" ran into the time limit of 12 seconds, which is no proof. The test with 200 % text protects what worked before |
| `pages.test.ts`, 3 of 13 fail | Name "Dashboard" instead of "Übersicht", no icons |

**Amounts** (SC-004): every amount on all pages is the same as on `main`, for a month with a surplus and
one with a shortfall, in both views, at 390, 768 and 1280 pixels.

**Existing tests that were changed.** They check what they checked before.

| Test | Change |
|---|---|
| `unit/pages.test.ts` | "Übersicht"; new test for the icons |
| `support/layout.ts`, `openMenu` | Waits for the top bar or the column |
| `feature-003-shell` | "Übersicht"; signing out stands in the navigation |
| `feature-007-navigation` | "Übersicht". On a computer: 232 instead of 208 pixels, the user stands in the navigation |
| `feature-006-selected-month` | Class of the message, now the component `Notice` |
| `feature-007-names` | The section title is no longer in capitals (FR-003) and so takes less width. The name in the test is longer, so that it is still cut off |

**Checks**

| Check | Result |
|---|---|
| Unit tests | 398 pass |
| Integration and isolation tests | 272 and 61 pass |
| End-to-end, phone and computer | 629 pass, 4 skipped, 1 fail, see below |
| Types, code, styles, format | No finding |
| `lint:boundaries` | No violation, in a copy without `.next`. With a local build it reports files of the build |
| `verify:design`, `verify:design-system`, image pins, OpenAPI | No finding, OpenAPI unchanged |
| Production build | Builds and starts |

The failure is the unstable test in `docs/known-e2e-failures.md`, `us3-offline`, "a save attempt offline
...". Repeated 48 times each on the same computer, it fails 3 times on `main` and 2 times with this
change, always with the same message.

**Keyboard pass**, by script in Chromium, with every stop and its focus frame recorded:

- 1280 pixels: "Zum Inhalt springen", name of the app, seven pages, "Abmelden", then month and view. The Enter key opens a page.
- 390 pixels: "Zum Inhalt springen", "Menü", after opening the seven pages and "Abmelden". Escape closes the menu, and the focus is on "Menü" again.

**Screen reader: open, for the owner.** An agent cannot do it. With VoiceOver on a Mac (Cmd+F5), in a
window at least 1024 pixels wide:

1. Open the overview and press Tab once. Expected: "Zum Inhalt springen".
2. Go on with Tab. Expected: the names of the seven pages without a word about their icons, and "Übersicht" announced as the current page.
3. Open "Monatsplan". Expected: now this page is the current one.
4. Go to the next month until the last one. Expected: "Dies ist der späteste verfügbare Monat." is read without moving there.
5. On the phone: open "Menü". Expected: announced as expanded, then the same seven pages.

### Decisions in phase 1

- **Page titles on a phone** have 20 instead of 28 pixels. Only sign in, register and confirm show them there, and feature 007 requires them on one line at 320 pixels.
- **Fields outside a card** use the darker border, because the lighter one reaches only 2.85:1 on the page background. Inside a card or dialog they use the lighter one, as in the images.
- **The month arrows, the choice of view and "Bearbeiten"** have 44 pixels on a computer too (FR-018). Their final look comes with their phases.

### Finding outside the spec

**"Zum Inhalt springen" does not skip the navigation.** Its target `#main` contains the navigation, so the
next Tab goes to the first entry. It was the same before this feature. Not repaired here.

### Phase 2: overview and monthly plan, 2026-12-24

**Seen to fail first** (T016, T018, T019), against `main`:

| Test | Reason |
|---|---|
| `aggregate.test.ts`, 6 new tests fail | Categories, lines and income come in the order of the input. "Changes no amount" fails for the same reason: it compares complete results, whose totals were already equal |
| `format-month.test.ts`, 1 of 3 fails | In `America/New_York`, "2026-12" gives "November 2026" |
| `feature-010-overview`, 15 of 15 fail | No summary, "Freizeit" before "Bildung" and "Nebentätigkeit" before "Festgehalt", no visible title on the plan. The checks of layout and size fail because their places do not exist yet |

**Amounts** (SC-004), for a month with a surplus and one with a shortfall, in both views, at 390, 768 and
1280 pixels: all 172 amounts per width are the same as on `main`, with one exception, which FR-010 wants.
The combined expenses of the summary are now two amounts, and in all 8 cases these add up to it to the
cent. What remains is written twice: as the largest figure and beside its part of the bar.

**Existing tests that were changed.** They check what they checked before, in the new places, and where
it says so a little more.

| Test | Change |
|---|---|
| `support/layout.ts` | New places of names, titles and amounts |
| `feature-003-plan`, `feature-004-appearance`, `feature-005-amount-entry`, `feature-005-edit-amount`, `feature-006-selected-month`, `feature-007-layout`, `feature-007-names`, `us8-amount-history` | New places only |
| `feature-007-remaining`, `feature-011-smoothed-single-month` | New places only. Not named in T026, but they look for the old classes too |
| `feature-006-direction` | What remains is checked in both places. The surplus has a reserve now, so that "Ausgaben 900,00 €" and "Rücklagen 100,00 €" are checked apart |
| `feature-007-months` | Four amounts below the largest figure. Two amounts of seven digits now fit beside each other at 412 pixels, so "does not fit" is checked at 320 |

**Checks**

| Check | Result |
|---|---|
| Unit tests | 432 pass |
| Integration and isolation tests | 272 and 61 pass |
| End-to-end, phone and computer | 660 pass, 4 skipped, 0 fail |
| Types, code, boundaries, styles, format | No finding |
| `verify:design`, `verify:design-system`, image pins, OpenAPI | No finding, OpenAPI unchanged |
| Production build | Builds and starts |

**Keyboard pass**, by script in Chromium, on both pages:

- 1280 pixels: after the navigation "Vorheriger Monat", "Nächster Monat", "Kassenwirksam", "Geglättet". The Enter key changes the month and the focus stays on the arrow. The Space key changes the view.
- 390 pixels: "Zum Inhalt springen", "Menü", then the same four. Shortened names are stops of their own, as before.
- Every stop has a visible focus frame.

**Screen reader: open, for the owner.** An agent cannot do it. With VoiceOver on a Mac (Cmd+F5):

1. Open the overview and read on from the title. Expected: "Verfügbar" with its amount, then income, expenses, reserves and the rest, each with its name. Nothing about the bar or the coloured squares.
2. Go on to "Ausgaben nach Kategorie". Expected: a heading, then "Gesamt Ausgabe" with the amount, then each category with percentage and amount.
3. Go to the list of headings (Ctrl+Option+U). Expected on the plan: "Monatsplan", "Einnahmen" and every category.
4. Go to a month with a shortfall. Expected: "Fehlbetrag" and "minus" before the amount.

### Decisions in phase 2

- **Texts of today stay** where an image differs without a requirement: "Verfügbar" instead of "Verfügbar im Dezember", and the mark "Rücklage" in the card of the reserves.
- **"Gesamt"** is no row any more. The total stands beside the title of its card, as in the images, and screen readers still hear the word.
- **The month arrows keep a border.** The images show none, but SC-003 requires 3:1 for the borders of buttons.
- **A month without income, expenses and reserves has no bar**, because there is no whole to divide.
- **A long category title on a computer** takes a second line. There it could not be opened.
- **Text of 200 % on a screen of 320 pixels**: the available amount stays the largest amount, but titles are larger. Eight digits on one line leave no room for more.

### Finding outside the spec

**Percentages below half a percent** differ between the pages, as before this feature: the overview writes
"0 %", the plan writes nothing. Not changed here.

### Phase 3: the next twelve months, 2026-12-25

**Seen to fail first** (T029, T030, T032). The first two ran against a function and a query that existed
but returned no months, the third against `main`:

| Test | Reason |
|---|---|
| `outlook.test.ts`, 13 of 13 fail | No months, and a wrong most expensive month |
| `dashboard-outlook.test.ts`, 7 of 8 fail | The same, and no query sent to the database. "Needs a session" already passed, because the empty query was protected from the start |
| `feature-010-twelve-months`, 14 of 14 fail | The card does not exist |

**Amounts** (SC-004, SC-005)

- All amounts of all pages are the same as on `main`, for a month with a surplus and one with a shortfall, in both views, at 390, 768 and 1280 pixels. One amount is new on the overview: the sentence about the most expensive month.
- 12 of 12 months equal the summary of their month in both views: in the API to the cent, and on the page, where the test goes through all twelve months.

**Existing tests that were changed**

| Test | Change |
|---|---|
| `us8-amount-history`, two tests | "The amount of this month appears nowhere" while an earlier month is chosen now means the cards of the chosen month. The twelve months always start with the current one (FR-024), so they show its amount |
| `support/layout.ts`, `missingOnPhone` | Leaves out the amounts above the bars and the short names of the months, because a phone shows fewer of them (FR-029). In return, `feature-010-twelve-months` checks that the list on a phone has all twelve months and all 36 amounts |
| `card.test.tsx`, `format-month.test.ts` | New cases only |

**Found by an existing test and repaired**: while a month was loading, the page jumped
(`feature-006-selected-month`). The chart measured its amounts before the cards below it had reserved
their height. It now measures after the whole page is laid out.

**Checks**

| Check | Result |
|---|---|
| Unit tests | 461 pass |
| Integration and isolation tests | 280 and 61 pass |
| End-to-end, phone and computer | 688 pass, 4 skipped, 0 fail |
| Speed of the overview on a phone (feature 001, SC-006) | First overview in under 2 seconds and change of month in under 1 second, both pass |
| Types, code, boundaries, styles, format | No finding. Boundaries in a copy without build output |
| `verify:design`, `verify:design-system`, image pins | No finding |
| OpenAPI | Generated again, `GET /dashboard/outlook` added |
| Production build | Builds and starts |

**Keyboard pass**, by script in Chromium:

- 1280 pixels: after the navigation, month and view comes "Als Liste zeigen". The Enter key opens the table, and the focus stays. The chart is no stop.
- 390 pixels: "Zum Inhalt springen", "Menü", the four of month and view, "Als Liste zeigen".
- Every stop has a visible focus frame.

**Screen reader: open, for the owner.** An agent cannot do it. With VoiceOver on a Mac (Cmd+F5):

1. Open the overview and read on from the summary. Expected: the heading "Die nächsten zwölf Monate", then one image that names the first and the last month and the most expensive one. Not twelve bars.
2. Go on. Expected: the sentence about the most expensive month, with a shortfall the one about the striped bars, then "Als Liste zeigen", announced as collapsed.
3. Open it with the Space key. Expected: a table with 12 rows and the columns "Monat", "Einnahmen", "Ausgaben und Rücklagen", "Verfügbar". A month with a shortfall says "Fehlbetrag" before its amount.
4. On the phone: open the list. Expected: the same, and no name of an amount is read twice.

### Decisions in phase 3

- **"Einnahmen" stands above the chart** with a piece of its line, not directly below the line as in the image. There it would cover bars and amounts as soon as the income is not above all of them. An income that changes is named as a range, "Einnahmen 2.100 bis 2.700".
- **Amounts that do not fit beside each other** on a tablet or computer, from about nine digits on: only those of the highlighted and the most expensive month are shown, as on a phone. The list has all of them.
- **The last column of the list is called "Verfügbar"**, as in the summary.
- **`Card` has a small note** beside its title.
- **Forced colours**: the stripes and the line are drawn in the colours of the system, because fills disappear there.

### Phase 4: commitments and transfers, 2026-12-25

**Seen to fail first** (T041), against `main`: 21 of 22 fail.

| Test | Reason |
|---|---|
| Commitment list | No cards |
| Three groups, order of the fields | No groups, another order |
| Amounts beside the form | They stand below it at 1280 pixels |
| Months in words, transfers like the other pages | "2027-01", no shared month selection |
| What removes something | The same colour as "Bearbeiten" |
| One card per destination | No cards |
| Checks of quickstart step 3, forced colours on or off | No cards |
| The same with 200 % text | Parts cut off on the list, the opened commitment and, on a computer, the transfers. The new commitment already fitted |

**Amounts** (SC-004): all 192 amounts per width are the same as on `main`, for a month with a surplus and
one with a shortfall, in both views, at 390, 768 and 1280 pixels. The total of a transfer destination now
stands beside its name instead of below its rows.

**Existing tests that were changed.** They check what they checked before.

| Test | Change |
|---|---|
| `support/amount-entry.ts`, `support/layout.ts`, `feature-005-edit-amount`, `feature-006-commitment-list`, `feature-006-direction`, `feature-007-layout`, `feature-007-months`, `feature-007-names`, `feature-007-new-commitment`, `feature-010-twelve-months`, `us2-capture` | New places only. `feature-006-direction` and `feature-010-twelve-months` are not named in T047, but they look for the old classes too |
| `feature-007-commitments` | New places. "The letter icon is hidden on a phone" is gone with the icon (FR-005). `feature-010-commitments` checks instead that no width has one. The sign that an entry opens is an icon instead of "›" |
| `feature-007-remaining` | New places. Months of single amounts in words |
| `us8-amount-history` | Chooses the month by its name in words. Not named in T047 |
| `design-system-contract.test.ts` and `scripts/verify-design-system.mjs` | 12 instead of 17 classes: `list`, `row`, `row__main`, `row__s` and `row__t` of the design system are not used any more |

**Checks**

| Check | Result |
|---|---|
| Unit tests | 464 pass |
| Integration and isolation tests | 280 and 61 pass |
| End-to-end, phone and computer | 731 pass, 4 skipped, 1 fail, see below |
| Types, code, boundaries, styles, format | No finding. Boundaries in a copy without build output |
| `verify:design`, `verify:design-system`, image pins, OpenAPI | No finding, OpenAPI unchanged |
| Production build | Builds and starts |

The failure is the unstable test in `docs/known-e2e-failures.md`, `us3-offline`, "a save attempt offline
...". In the complete run on `main` the same test failed with the same message. Repeated 24 times each on
its own, it passes every time, on `main` and with this change.

**Keyboard pass**, by script in Chromium, at 1280 and 390 pixels:

- Commitments: after the navigation "Neue Verpflichtung", then one stop per entry.
- Opened commitment: the fields in the order of the image, "Änderungen speichern", then for each amount "Bearbeiten" and "Entfernen", the form for a new amount, and the same for single months. On a phone "Verpflichtungen", the way back, comes before the fields.
- New commitment: the same fields, with "Betrag in Euro" as the last one of "Zahlung".
- Transfers: "Vorheriger Monat", "Nächster Monat". The Enter key changes the month, and the focus stays on the arrow.
- Every stop has a visible focus frame. The calendar inside a date field is drawn by the browser itself, as before.

**Screen reader: open, for the owner.** An agent cannot do it. With VoiceOver on a Mac (Cmd+F5):

1. Open "Verpflichtungen" and go to the list of headings (Ctrl+Option+U). Expected: "Verpflichtungen", "Einnahmen" and every category.
2. Read one entry. Expected: name, accounts, rhythm, amount, "Bearbeiten". No single letter before the name.
3. Open a commitment and go through the fields with Tab. Expected: "Grunddaten", "Zahlung" and "Vertrag" are announced as groups when their first field is reached.
4. Go on to the amounts. Expected: "Betrag ab … bearbeiten", then "Entfernen". Months are read in words.
5. Open "Überweisungen". Expected: each account as a heading, then "Gesamtbetrag Zielkonto" with the amount.
6. On the phone: swipe through "Verpflichtungen". Expected: one target per entry, "Miete Bearbeiten".

### Decisions in phase 4

- **Texts of today stay** where an image differs without a requirement: "monatl." instead of "monatlich", "Betrag" instead of "Abweichender Betrag", dates without "ab", and the mark "Anteil".
- **"Betrag hinzufügen"** stood above the form and on its button. The heading is now only for screen readers, as in the image. "Gesamt" is no row any more, as in phase 2.
- **"Frist endet bald"** has the red of the design system, as in the image, and stands beside the deadline at every width.
- **Date and amount stand beside each other** if "September 2026" and an amount fit, otherwise below each other, for example at 1024 pixels.
- **Cards have less inner distance below 360 pixels**, so that a choice of 30 letters still fits into its field.
- **Text of 200 % on a screen of 320 pixels**: buttons and fields have less inner distance, so that a complete date and every button fit.

### Finding outside the spec

**The accounts on the transfers page have no fixed order.** The same data can show them in another order
after a change. It was the same before this feature, and FR-012 names only categories and commitments. Not
changed here.

### Phase 5: settings and sign in, 2026-12-26

**Seen to fail first** (T050, T051), against `main`: 34 of 40 fail.

| Test | Reason |
|---|---|
| `feature-010-settings`, 28 of 28 fail | No cards, no named group of fields, no name of the app before signing in. "Löschen" has the colour of "Umbenennen". Dialogs have square corners |
| `feature-010-all-pages`, 6 of 12 fail | No cards on the six pages of this phase. The other six pages already met the floor |

**Amounts** (SC-004): all 192 amounts per width are the same as on `main`, for a month with a surplus and
one with a shortfall, in both views, at 390, 768 and 1280 pixels.

**Existing tests that were changed**

| Test | Change |
|---|---|
| `feature-010-commitments`, `feature-010-overview` | The checks for small texts and weak borders moved word for word to `support/look.ts`, because a third test needs them. There they also leave out scripts and styles |
| `field-group.test.tsx`, `modal.test.tsx` | New cases only |

`support/layout.ts`, `feature-007-layout` and `feature-007-remaining`, named in T055, needed no change:
accounts and categories are still a table, and the tests look for its rows and cells.

**Checks**

| Check | Result |
|---|---|
| Unit tests | 467 pass |
| Integration and isolation tests | 280 and 61 pass |
| End-to-end, phone and computer | 811 pass, 4 skipped, 1 fail, see below |
| Types, code, boundaries, styles, format | No finding. Boundaries in a copy without build output |
| `verify:design`, `verify:design-system`, image pins, OpenAPI | No finding, OpenAPI unchanged |
| Production build | Builds and starts |

The complete run had 807 passes and 5 failures. Two tests failed on both the phone and the computer and
found real faults, which are repaired: on a phone, "Löschen" touched a name that can be opened, and with
text of 200 % the amounts in the list of the twelve months were cut off. Afterwards the specs for layout,
settings, overview, twelve months and offline ran again, 238 tests, and all pass. The complete run was not
repeated after this repair of two style rules. The fifth failure is the unstable test in
`docs/known-e2e-failures.md`, `us3-offline`, "a save attempt offline ...", which also failed on `main` and
passed in the second run.

**Keyboard pass**, by script in Chromium, at 1280 and 390 pixels:

- Accounts and categories: after the navigation, "Umbenennen" and "Löschen" for each entry, then the fields and the button for a new entry. On a phone, a shortened name is a stop of its own, as before.
- Dialogs: the first field has the focus, then the buttons, and "Schließen" last, although it stands beside the title. Escape closes the dialog, and the focus is back on the button that opened it.
- Data management: "Daten herunterladen", both fields, "Konto unwiderruflich löschen".
- Sign in, register, confirm: "Zum Inhalt springen", the fields from top to bottom, the button, the link to the other page.
- Every stop has a visible focus frame.

**Screen reader: open, for the owner.** An agent cannot do it. With VoiceOver on a Mac (Cmd+F5):

1. Sign out and read the sign-in page from the top. Expected: "Finanzplaner" without a word about its sign, then the heading "Anmelden", both fields with their names, the button, the link.
2. Enter a wrong password. Expected: the message is read, and the focus is on "Passwort".
3. Open "Konten" and go through the list. Expected: a table with the columns "Name", "Notiz" and "Aktionen", although their titles are not visible.
4. Press "Löschen" for an account that is in use. Expected: the dialog "Konto wird verwendet" and its text are read. After Escape the focus is on "Löschen" again.
5. Open "Datenverwaltung". Expected: "Konto löschen" is announced as a group when its first field is reached.

### Decisions in phase 5

- **The link to the other page** ("Noch kein Konto? Registrieren.") stands below the card, as in the image. So each page puts its content into the card, and `(auth)/layout.tsx` provides the name of the app and the width.
- **The titles of the columns** of accounts and categories are only for screen readers at every width, as in the image. Before, only a phone hid them.
- **"Konto unwiderruflich löschen"** is no longer a filled button in the accent colour (FR-002, FR-017), but a bordered one with red text, and as wide as its words.
- **"×" in dialogs** stands beside the title. In the page it stays the last part, so that the first field still gets the focus.
- **Texts that no page uses** are removed from `de.json`, among them a complete second block for accounts and categories, which the later one replaced. No visible text changes.
- **`.data-table`** is now styled in `components.css`, and the list of the twelve months uses it without rules of its own for lines and distances.

### Finding outside the spec

**The entries of the commitment list have no fixed order within a category**, like those of the transfers
(phase 4). The same data showed "Kfz-Versicherung" before and after "Privathaftpflicht". It is the same on
`main`. Not changed here.

## Final comparison, 2026-12-26

| Criterion | Result |
|---|---|
| SC-001, all 12 pages match the images | **Open, for the owner**, on a computer and on the own phone. Images of all pages were taken at 390, 768 and 1280 pixels |
| SC-002, texts below 13 pixels | 0 on 12 pages at 320, 390, 768 and 1280 pixels, apart from `.pill` (`feature-010-all-pages`) |
| SC-003, borders and accessibility | 0 borders of fields and buttons below 3:1, 0 serious or critical findings, at the same widths |
| SC-004, amounts | Every amount as on `main` in each phase, except that the combined expenses appear as two parts (phase 2) |
| SC-005, twelve months | 12 of 12 equal their summary in both views (`feature-010-twelve-months`) |
| SC-006, sideways scrolling | None on 12 pages from 320 pixels on |
| SC-007, parts and replacements | Each part of FR-031 exists once. Found and joined: the name of the app with its sign (navigation and sign in), the lines and distances of tables. Each replacement is defined once, in `globals.css`. Every row of `PROMOTE.md` was compared with the code |
| SC-008, checks | All pass, apart from the unstable test in `docs/known-e2e-failures.md`. No new exception |

**Implemented**, as the owner decided on 2026-12-26 (T058). Two checks are still open, both for the
owner: the comparison of the 12 pages (SC-001), and the screen-reader passes of phases 1 to 5, for none
of which a result was reported.

## Handover

The feature has no further phase. For whoever builds the next page:

- Start from `PageHeader`, `Card`, `FieldGroup` and `ListRow`. `PROMOTE.md` lists all parts and where they are used.
- `FieldGroup` can have an introduction (`intro`), and a message and buttons inside its card (`actions`).
- `.ui-stack` puts parts below each other, `.ui-modal__actions` holds the buttons of a dialog, `.ui-removes` marks a button that deletes.
- A new page belongs into the list in `feature-010-all-pages.spec.ts`, which checks the floor for every page.
- The findings outside the spec, named in phases 1, 2, 4 and 5, are not repaired. Each needs its own specification.
