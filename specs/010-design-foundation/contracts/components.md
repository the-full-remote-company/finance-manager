# Contract: Shared Components and Pages

Texts come in as properties. The components know no language, no address and no API.

## Components in `packages/ui`

| Component | Purpose | Rules |
|---|---|---|
| `Card` | Title, optional total, content | Heading level is a property. Transparent border for forced colours |
| `PageHeader` | `<h1>` and actions | Below 1024 pixels the title is only for screen readers, as today |
| `ListRow` | Name, details, amount, action | Structure for phones as in feature 007: the amount moves to the next line, the name keeps its length |
| `FieldGroup` | Heading and fields | `role="group"`, two columns from 768 pixels on |
| `MonthNav` | Month and two arrows | Arrows 44 by 44 pixels with a name, disabled at the ends of the period |
| `ViewSwitch` | "Kassenwirksam", "Geglättet" | Uses `.seg`, `aria-pressed`, 44 pixels high |
| `Summary` | Largest figure, `ShareBar`, four amounts | "Fehlbetrag" and a minus below zero. All amounts as text |
| `ShareBar` | Division of one whole | `aria-hidden`, because the amounts stand beside it. Never wider than its place |
| `OutlookChart` | Twelve bars, income line, list | See research R5 |
| `Notice` | Empty, loading, offline, error | The status region exists before its text does |
| `Icon` | One of 13 drawings | Always `aria-hidden` |

`Amount`, `AmountField`, `Name`, `Table`, `Modal`, `Select` and `DatePicker` keep their properties and
get the new look. The navigation stays in the app shell, because it needs addresses.

**Each new component has a test** for its structure and names, and one Playwright run covers all of
them for keyboard, 200 % text and forced colours on the pages that use them.

## Pages

| Page | Structure, top to bottom |
|---|---|
| Overview | Title with month and view; `Summary`; twelve months; "Ausgaben nach Kategorie"; "Rücklagen"; load time |
| Monthly plan | Title with month and view; `Summary`; income; one card per category; load time |
| Commitments | Title with "Neue Verpflichtung"; one card per section |
| New commitment | `FieldGroup` "Grunddaten", "Zahlung" (with the amount), "Vertrag"; button |
| Edit a commitment | The same groups and button; beside them amount history and single-month amounts, below them on phones and tablets |
| Transfers | Title with month; one card per destination with its total |
| Accounts, categories | Title; card with the list; card for a new entry |
| Data management | One card for the export, one for deleting |
| Sign in, register, confirm | Name of the app; one card, at most 26 rem wide |

## Look

| What | Value |
|---|---|
| Card | `--radius-lg`, inner distance `--space-6`, `--space-4` below 768 pixels |
| Distance between cards | `--space-5` |
| Titles | Page 28 pixels, card 18 pixels, `--font-display`. Text 15 or 16, details at least 13 |
| Navigation column | 232 pixels wide; open page with tinted ground, bold text and `aria-current` |
| Actions that remove | `--color-danger-fg` and their word, never `--color-loss` |

## Existing tests that describe the old look

They keep what they check. Only the place where they look changes. [tasks.md](../tasks.md) names the files per pull request.

| Test | Why it changes |
|---|---|
| `unit/pages.test.ts` | "Dashboard" becomes "Übersicht" (FR-008) |
| `feature-003-shell`, `feature-007-navigation` | The top bar is hidden on a computer. Below 1024 pixels everything stays |
| `feature-006-direction`, `feature-007-months` | Three cards become one summary. "Ausgaben 900,00 €" with reserves becomes expenses and reserves, each with its amount (FR-010) |
| `feature-006-selected-month`, `support/layout.ts` | New places for names, titles and amounts |
| `feature-006-commitment-list`, `feature-007-commitments` | The letter icon is gone (FR-005) |
| `feature-005-*`, `us8-amount-history`, `feature-007-names`, `us6-transfers` | Class names of rows; month written in words on the transfers page (FR-014) |

If another test fails, that is a finding to explain in the pull request, not a test to change quietly.
