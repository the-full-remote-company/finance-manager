# Research: Design Foundation

Items marked "tried" were tested on 2026-12-23 in this repository and removed again.

## R1. Where the styles of shared components live

- **Decision**: `packages/ui/src/styles/components.css`, imported by `globals.css` into the existing layer `app`. Class names start with `ui-`. Existing classes move when their component is reworked.
- **Rationale**: A component and its look belong together. Today `globals.css` has 1,343 lines and mixes both with page layout.
- **Tried**: The production build puts the rules into the layer `app`. `lint:styles`, `verify:design` and `verify:design-system` pass.
- **Alternatives**: Everything in `globals.css`: no change, but no foundation either. CSS modules: a second way of styling. Tailwind utilities only: the states for narrow screens and forced colours become unreadable.

## R2. Replacements for missing values

- **Decision**: One block at the top of the layer `app` in `globals.css` with custom properties that start with `--app-`, each with the number of its need. Components use only these names, never the value behind them.
- **Tried**: Existing values and `opacity` pass all style checks. `color-mix()` passes `verify:design` and fails `lint:styles`, so it is not used.
- **The lighter fill** is a solid area with `opacity`. It must not contain text, because the text would fade too.

## R3. The twelve months come from one query

- **Decision**: A new query `dashboard.outlook` returns all twelve months for one view ([contracts/outlook.md](contracts/outlook.md)).
- **Rationale**: One request and three database queries. Its address starts with `dashboard.`, so the existing offline rules apply without change: kept for offline reading, dropped after every change (FR-030).
- **Alternatives**: Twelve calls of `dashboard.month`: 36 database queries, complete categories that nobody shows, and a chart that fills piece by piece. A calculation in the browser: Article VI, and it would need every amount there.

## R4. Equal to the summary to the cent

- **Decision**: `packages/core` calls the existing `aggregateMonth` once per month and keeps only the totals. For each month it passes only the single-month amounts of that month, exactly as `dashboard.month` does.
- **Rationale**: One calculation cannot contradict itself.
- **Found, tried**: With all single-month amounts, the smoothed view gives other results than today: 200 €, 200 €, 200 € instead of 200 €, 100 €, 100 € for a quarterly 300 € that is set to 600 € once. The first is what "geglättet" promises, so today's result is an error in `dashboard.month`. It is not repaired here (FR-022). Whoever repairs it changes one function that both queries share.

## R5. Chart without a library

- **Decision**: HTML and CSS. Each month is a column with a bar and a piece of the income line at its own height, so the line follows an income that changes. Heights are percentages of the largest amount of the twelve months, bars or income.
- **Rationale**: Twelve bars need no library, and a new package would need a decision record. Percentages in `style` are used today and allowed by the content security policy.
- **Screen readers**: The chart is one image with a text alternative (range of months and the sentence of FR-027). The list has every amount.
- **The list** is a `<details>` element with a table. Opening it works by keyboard and without script.
- **A month with a shortfall** has a striped bar, and a line below the chart explains the stripes in words. A small symbol was rejected: FR-005 forbids icons without a word.

## R6. Lengths of bars

- **Decision**: Calculated from `bigint` with four digits, in `packages/ui`. The whole of the summary bar is the larger of income and expenses with reserves, so it is never exceeded. With an income of zero and expenses, the bar shows expenses and reserves only.
- **Rationale**: Only lengths are fractions. Every amount is shown from its exact value.

## R7. Icons

- **Decision**: A component `Icon` with 13 own line drawings from the preview, always `aria-hidden`.
- **Alternatives**: An icon package: a new dependency for 13 shapes, and a decision record.

## R8. Fixed order

- **Decision**: `aggregateMonth` sorts categories, their lines and the income by amount, largest first, then by name in German order, then by id.
- **Rationale**: Overview, plan and later clients get the same order. The id makes it certain even with the same name twice.
- **Effect**: Amounts do not change. The commitment list keeps its order, because FR-012 does not name it.

## R9. Navigation

- **Decision**: The existing elements stay. From 1024 pixels on, the top bar is hidden, and the column shows the name of the app, the pages, the user and signing out. The column stays in view while the page scrolls and scrolls by itself when the window is low. Below 1024 pixels, structure and behaviour of feature 007 stay.
- **Rationale**: One navigation for all widths, as before. The tests of feature 007 for the menu stay valid.

## R10. One month selection for three pages

- **Decision**: `MonthNav` and `ViewSwitch` in `packages/ui`, and one hook for month and view in the app. Transfers use the same without the view. `formatMonth` writes "Dezember 2026" everywhere, also for the single-month amounts of a commitment, as the image shows.
- **Found**: The month name is formatted from a date in UTC with the local time zone. West of Greenwich it shows the month before. The shared function sets UTC.

## R11. Fields in groups

- **Decision**: `FieldGroup` is a card with a heading and `role="group"`, named by that heading. The order of the fields follows the image, for the eye and the keyboard alike. The amount history and the single-month amounts keep their own forms beside the main form.
- **Alternatives**: `<fieldset>` with `<legend>`: the same meaning, but a legend cannot be placed freely in a card in all browsers.
- **Effect**: Names, ids and labels of the fields stay, so tests that fill in forms stay valid.

## R12. Forced colours and large text

- **Decision**: Cards and bars have a transparent border, which the system draws in forced colours. Shadows and fills disappear there, so nothing may depend on them. Tests run the shared components with forced colours and with 200 % text.
- **Rationale**: FR-001 and FR-032.
