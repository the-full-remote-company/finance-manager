# Design system promotion candidates

Required by Article V. `@tfrc/product` is consumed, never forked; components it
does not ship are built locally in `packages/ui` on its published tokens.

**The rule**: a component is promoted upstream on its **third identical use**,
never earlier, and the local duplicates are deleted in the same upstream release
cycle. The design system counts **products**, not screens: a pattern is due when
three products use it, and any number of screens in this one app counts as one
use. React implementations stay in this repository; only CSS and tokens
graduate.

**Why three**: promoting on first duplication produces wrong abstractions that
cost quarters to unwind. Two uses is a coincidence; three is a pattern.

## Upstream decisions of 2026-12-16

- **Drop-down list and date field** are covered by the design system's field
  style: `.field` styles `input`, `select` and `textarea` since release 1.2.5.
  They are no promotion candidates any more.
- **Table and dialog** stay in this app. Promotion counts products, and one of
  three products uses them.

This file MUST be updated in the same commit that makes it stale. A stale
tracking file is worse than none, because the next contributor will trust it.

## Candidates

| Component | Uses | Where | Promote at | Notes |
|---|---|---|---|---|
| `Table` | 3 | `settings/accounts`, `settings/categories`, `OutlookChart` (list of the twelve months) | 3 products — not due | Stays in this app (upstream decision of 2026-12-16): one of three products uses it. Since feature 007 with explicit roles, because its rows are stacked on a phone. Look: `.data-table` in `components.css` (feature 010). |
| `DatePicker` | 7 | `commitments/new` (start date, contract end date, notice deadline, 3), `commitments/[id]` (same 3 fields + amount-history effective-from, 4) | — | Covered by the design system's `.field` (upstream decision of 2026-12-16). Not a candidate. |
| `Select` | 14 | `settings/categories` (direction, 1), `commitments/new` (direction, kind, category, source account, transfer account, rhythm, 6), `commitments/[id]` (the same 6, month of a single amount, 7) | — | Covered by the design system's `.field` (upstream decision of 2026-12-16). Not a candidate. |
| `Modal` | 5 | `settings/accounts` (rename, still-referenced), `settings/categories` (rename, still-referenced), `commitments/[id]` (edit amount) | 3 products — not due | Stays in this app (upstream decision of 2026-12-16): one of three products uses it. Look of a card, and on a phone the full width: `.ui-modal*` in `components.css` (features 007 and 010). |
| `AmountField` | 4 | `commitments/new` (amount, 1), `commitments/[id]` (amount from a date, single-month amount, edit dialog, 3) | 3 products — not due | Added in feature 005. Label, decimal keypad, message and cursor handling; the rule for reading the text is passed in from `packages/core` and stays here. Used by this product only. |
| `Name` | 7 | `ListRow` (1), `plan` (card titles, 1), `commitments` (card titles, 1), `transfers` (card titles, source account, 2), `settings/accounts` (1), `settings/categories` (1) | 3 products — not due | Added in feature 007. A name on one line; below 1024 pixels, one that is cut off becomes a button that shows it completely. Used by this product only. |
| `Icon` | 15 | app navigation (7 pages), name of the app (1), top bar (menu), `commitments` (new commitment, way back to the list, 2), `MonthNav` (2), `OutlookChart` (1), `ListRow` (1) | 3 products — not due | Added in feature 010. 13 line drawings, always hidden from screen readers. Used by this product only. |
| `Card` | 23 | summary of a month (1), `dashboard` (twelve months, expenses, reserves, 3), `plan` (income, categories, 2), `commitments` (section, empty, nothing set up yet, 3), `commitments/[id]` (amount history, single-month amounts, not found, 3), `transfers` (destination, empty, 2), `settings/accounts` (1), `settings/categories` (1), `settings/data` (export, 1), `sign-in` (1), `register` (form, registered, 2), `confirm` (confirm, refused link, 2), `FieldGroup` (1) | 3 products — not due | Added in feature 010, replaces the classes `.card*`. Used by this product only. |
| `PageHeader` | 10 | month header of `dashboard` and `plan` (1), `commitments` (list, nothing set up yet, 2), `commitments/new` (1), `commitments/[id]` (form, not found, 2), `transfers` (1), `settings/accounts` (1), `settings/categories` (1), `settings/data` (1) | 3 products — not due | Added in feature 010, replaces `.cl-page-header`. Used by this product only. |
| `Notice` | 6 | month header of `dashboard` and `plan` (first and last month, 2), `transfers` (the same, 2), `month-content` (loading, offline, not loaded, 1), `outlook-card` (the same, and empty, 1) | 3 products — not due | Added in feature 010, replaces `.status-banner`. Used by this product only. |
| `Summary` | 1 | summary of a month, on `dashboard` and `plan` (1) | 3 products — not due | Added in feature 010, replaces `.kpi-*`. What is left, a bar of the income, four amounts. Used by this product only. |
| `ShareBar` | 2 | `Summary` (1), `dashboard` (categories, 1) | 3 products — not due | Added in feature 010, replaces `.progress-*`. Hidden from screen readers, because the amounts stand beside it. Used by this product only. |
| `MonthNav` | 2 | month header of `dashboard` and `plan` (1), `transfers` (1) | 3 products — not due | Added in feature 010, replaces `.month-nav*` and `.transfers-month`. Used by this product only. |
| `ViewSwitch` | 1 | month header of `dashboard` and `plan` (1) | 3 products — not due | Added in feature 010, on the design system's `.seg`. Used by this product only. |
| `ListRow` | 8 | `dashboard` (categories, reserves, 2), `plan` (income, lines of a category, 2), `commitments` (1), `commitments/[id]` (amount history, single-month amounts, 2), `transfers` (1) | 3 products — not due | Added in feature 010, replaces `.cat-row*`, `.pl-*`, `.line-end`, `.cl-*`, `.transfer-row` and `.amount-row*`. With a link, the whole row opens on a phone. Used by this product only. |
| `FieldGroup` | 9 | `commitments/new` (3), `commitments/[id]` (3), `settings/accounts` (1), `settings/categories` (1), `settings/data` (delete, 1) | 3 products — not due | Added in feature 010. Fields that belong together, in a `Card` with their name, if needed with an introduction, a message and buttons. Used by this product only. |
| `OutlookChart` | 1 | `dashboard` (twelve months, 1) | 3 products — not due | Added in feature 010. Twelve bars, a line for the income, a sentence and a list, without a library. Used by this product only. |

The look of the components added in feature 010, and of `Name`, is in `packages/ui/src/styles/components.css`. Their
classes start with `ui-`, except `.name*`. `.ui-removes` marks a button that deletes or removes something, `.ui-stack` puts parts below each other, and `.ui-modal__actions` holds the buttons of a dialog. The same file sets the ground of the page and the sizes of titles and text.

`Uses` counts the places in this app that render a component, not its existence
in `packages/ui/src`. For promotion they count as one product. Nothing here is due
for promotion.

## Replacements for missing values (feature 010)

The design system lacks these values in 1.2.5. The needs, with their measured contrast, are in
[design-system-needs.md](specs/010-design-foundation/design-system-needs.md). Each replacement is defined
once, at the top of the layer `app` in `apps/web/app/globals.css`, and uses only existing values. Once a
release provides the value, that one place changes.

| Need | Replacement | Stands for |
|---|---|---|
| 1 | `--app-control-border`, `--app-control-border-on-ground` | A border for fields and buttons with at least 3:1, on white and on the page background |
| 2 | Rule for `.field` and `.btn--secondary` | Both with the border of need 1. Check with every release |
| 3 | `--app-text-muted` | Muted text with at least 4.5:1 |
| 4 | `--app-card-shadow` | A soft shadow for cards |
| 5 | `--app-chart-fill-opacity` | A second, lighter fill of the accent, only on areas without text. |
| 6 | `--app-bar-rest` | A neutral fill for the rest of a bar |
| 7 | Rule for `.field textarea` | Vertical inner spacing. Check with every release |

## CSS utility classes (feature 003)

Feature 003 introduced CSS utility classes in `apps/web/app/globals.css` that
are built on `@tfrc/product` tokens but are **not components in `packages/ui`**.
They are app-specific layout primitives and are not candidates for upstream
promotion (they encode product-specific visual patterns, not generic UI
components). Recorded here for completeness.

| Class namespace | Purpose | Promotion candidate |
|---|---|---|
| `.app-*` | App shell: the navigation as a column with the name of the app, the pages, the user and signing out (`.app-sidebar*`), the content area, and below 1024 pixels the top bar with the menu button and the name of the page (`.app-topbar*`, features 007 and 010) | No — layout is product-specific |
| `.skip-link` | "Zum Inhalt springen", only visible with the focus, at every width (features 007 and 010) | No — layout helper |
| `.back-link` | Way back from a commitment to the list, below 1024 pixels (feature 007) | No — used on 2 pages of one product |
| `.complete-name` | Complete long name above the form of an opened commitment, below 1024 pixels (feature 007) | No — used on 1 page |
| `.app-name*` | Name of the app with its sign, in the navigation and before signing in (feature 010) | No — product-specific |
| `.auth*` | Pages before signing in: one column of limited width with the name of the app, the card, and the way to the other page (feature 010) | No — layout is product-specific |
| `.settings-cards`, `.settings-list*` | Cards of the settings pages, and the `Table` of accounts and categories: note or direction below the name, actions at the end (feature 010) | No — used on 3 pages of one product |
| `.outlook-card*` | Distance around the card with the twelve months, and its height while it loads (feature 010) | No — used on 1 page |
| `.presentation-hint`, `.retrieved-pill` | Hint about smoothed amounts and load time, on overview and monthly plan (features 003 and 010) | No — layout helper |
| `.commitment-accounts`, `.commitment-deadline`, `.commitment-description` | What stands below the name of a commitment in the list (features 007 and 010) | No — finance-specific |
| `.transfer-details*` | Source account and share of a transfer (feature 010) | No — finance-specific |
| `.commitment-edit*` | An opened commitment: form, and its amounts beside it or below (feature 010) | No — used on 1 page |
| `.amount-form*`, `.amount-actions` | Form and buttons of the amount history and the single-month amounts (feature 010) | No — used on 1 page |
| `.form-submit`, `.form-error` | Button and message below the groups of a form (feature 010) | No — layout helper |
| `.setup-links` | Two ways to go on while nothing is set up yet (feature 010) | No — layout helper |

## Consumed from `@tfrc/product@1.2.5`

12 classes, exactly those found in the markup (feature 004, T019 and T056; the last five of lists and rows left with feature 010), asserted by
`packages/ui/tests/design-system-contract.test.ts` and
`scripts/verify-design-system.mjs` so an upstream rename fails our build rather
than a screen:

`.amt` `.amt--gain` `.amt--loss` `.btn` `.btn--block` `.btn--ghost`
`.btn--primary` `.btn--secondary` `.field` `.num` `.pill` `.seg`

`--color-gain` and `--color-loss` are reserved by the package for literal market
direction. In this product, income and expense direction is literal money
direction, so `.amt--gain` and `.amt--loss` are correct consumers. The
reserve-versus-expense distinction and the offline staleness indicator are
*status*, not direction, and use neither.

## The design system checker

`pnpm verify:design` runs `tfrc-verify` from the installed `@tfrc/product`, never
a downloaded one, for the repository root, `apps/web` and `packages/ui`. A
warning or an allowed raw value fails it like a violation (Article V, decision
record 0013). `pnpm verify:design-system` adds the two checks it lacks: no copied
design-system CSS, and every class above exists in the installed package.

## Darker than the design system because of contrast

Feature 004 (pull request 4). The design system's muted text,
`--color-text-muted`, is too light for text (2.47:1 to 3.02:1, see open topic 1
below). These places use the replacement `--app-text-muted` instead (need 3
above). No design-system value is redefined. When a release provides a muted
text of at least 4.5:1, the replacement can be removed.

| Place in `apps/web/app/globals.css`, if no other file is named | What it shows |
|---|---|
| `.app-sidebar__section-label`, `.app-sidebar__user` | Section label and name of the user in the navigation |
| `.presentation-hint` | Hint about smoothed amounts (dashboard, monthly plan) |
| `.retrieved-pill` | "Stand: …" load time (dashboard, monthly plan) |
| `.ui-summary__label`, `.ui-summary__amount dt` (`components.css`) | Names of the amounts in the summary |
| `.ui-card__note`, `.ui-outlook__legend`, `.ui-outlook__amount`, `.ui-outlook__names`, `.ui-outlook__stripes` (`components.css`) | Texts of the chart of the twelve months |
| `.ui-row-end__detail` (`components.css`) | Share of a category, "geglättet" or the rhythm beside an amount |
| `.ui-list-row__details` (`components.css`) | Accounts, deadline and description below a name |
| `.settings-list` (second column) | Note of an account, direction of a category |

Measured contrast, computed from the colour values of release 1.2.5:

| Background | Muted text | Secondary text |
|---|---|---|
| White (cards, lists) | 3.02:1 | 7.21:1 |
| Page background | 2.85:1 | 6.80:1 |
| Grey (sunken) | 2.67:1 | 6.38:1 |
| Green tint (success, gain) | 2.57 to 2.61:1 | 6.13 to 6.23:1 |
| Red tint (danger, loss) | 2.47 to 2.49:1 | 5.88 to 5.93:1 |

## Open upstream topics

Reported to the design system only once this repository is public, because
the design system's repository is public and would name this one.

1. **Contrast of muted text and of control borders.** `--color-text-muted`
   measures 2.47:1 to 3.02:1 on the app's backgrounds, below the 4.5:1 text
   needs. Borders of buttons and fields stay below 3:1, and the release offers
   no border value that reaches it.
2. **Inner spacing of multi-line fields.** `.field textarea` has no vertical
   padding, so text touches the upper border.

## Registration as a consumer

Once this repository is public, this app is to be registered in the
design system's `CONSUMERS.md`, with the version it uses (`@tfrc/product`
1.2.5 today) and that it runs the checker in CI (`pnpm verify:design`). Not
before: the design system's repository is public and would name this one.
