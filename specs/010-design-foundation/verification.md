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

## Handover

For phase 3:

- **Place of the twelve months**: in `dashboard/page.tsx` directly below `<MonthSummary>`, but outside `MonthContent`, or it would disappear while a month is loading. `MonthContent` shows summary and categories together today, so it has to be divided for that.
- **Parts**: `ShareBar` divides one whole and is no column chart. The classes `ui-tone--strong` and `ui-tone--light` are the two fills, also for the chart. The lighter one must not contain text.
- **View and month**: `usePlanningMonth` and `usePlanningView` in `apps/web/lib/use-planning-month.ts`. `formatMonthLong` in `apps/web/lib/format-month.ts` writes a month.
- **`screens/`** finds amounts by their text, so the whole euros of the chart (without "€") do not count, but the sentence and the open list do.

For phase 4:

- **`ListRow`** has name, detail, amount and what stands below. Commitments and transfers need more, such as accounts, an action or the whole entry as a link: add it there.
- **`MonthNav`** replaces `.transfers-month`. Its rules for phones stand in `globals.css`, because they depend on the top bar. The name of the navigation is a property: transfers has its own.
- **`MonthHeader`** in `_components` is for pages with a view. Transfers needs month and title only.
- **Month inside `PageHeader`**: on a phone neither the header nor its actions are a box there, so that the month stays in view while scrolling.

Still old on purpose: `.cl-*`, `.transfers-month`, `.data-table*` and everything on the pages of phases 4 and 5.
