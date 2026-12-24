# Verification: Design Foundation

Recorded results, one part per phase. The database `finance` was not used.

## Baseline

`main` at `3659aa4`, 2026-12-23, before the first change of phase 1.

| Tests | Result |
|---|---|
| End-to-end, phone and computer | 604 pass, 4 skipped, 0 fail |
| Images and amounts (`screens/`), taken twice | All 12 pages at 390, 768 and 1280 pixels. The amounts of both runs are equal, and equal at the three widths |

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

### Decisions while building

- **Page titles on a phone** have 20 instead of 28 pixels. Only sign in, register and confirm show them there, and feature 007 requires them on one line at 320 pixels.
- **Fields outside a card** use the darker border, because the lighter one reaches only 2.85:1 on the page background. Inside a card or dialog they use the lighter one, as in the images.
- **The month arrows, the choice of view and "Bearbeiten"** have 44 pixels on a computer too (FR-018). Their final look comes with their phases.

### Finding outside the spec

**"Zum Inhalt springen" does not skip the navigation.** Its target `#main` contains the navigation, so the
next Tab goes to the first entry. It was the same before this feature. Not repaired here.

## Handover

For phase 2:

- **Parts**: `Card`, `PageHeader`, `Notice` and `Icon` are in `packages/ui`, their look in `packages/ui/src/styles/components.css`. `flush` lets rows reach the edges of a card.
- **Still old on purpose**: `.kpi-*`, `.dash-header`, `.month-nav*`, `.cat-row*`, `.pl-*` on overview and plan, and everything on the pages of phases 4 and 5.
- **Month inside `PageHeader`**: on a phone the month stays in view while scrolling. It can only do so within its parent, so it must not be enclosed by the header there. Today `.dash-header` has `display: contents` below 768 pixels.
- **Card total**: the rows "Gesamt" on the overview are still rows. The images show them as `total` of the card.
- **`--app-chart-fill-opacity`** is defined and not used yet.
- **Images and amounts**: run `screens/` on `main` first (`screens.config.ts` says how). It finds everything by its text and not by a class.
