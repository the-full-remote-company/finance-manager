# Data Model: Adopt the Current Design System Release

No stored data changes: no table, no column, no migration. What changes is which design-system
value each style uses. This file lists those replacements, so that a later release can be checked
against them.

## Colours

| Where | Today | After | Contrast after |
|---|---|---|---|
| Top bar background | `--product-capital` | `--theme-product-hue` (same value) | unchanged |
| Top bar text, brand, button text | `#fff` | `--color-accent-fg` (same value) | 5.24:1 |
| User name in the top bar | `#fff` at `opacity: 0.8` | `--color-accent-fg`, no opacity | 5.24:1 (today about 4.0:1) |
| Sign-out border | `rgba(255 255 255 / 0.3)` | `--color-accent-fg-line` | unchanged |
| Sign-out border on hover | `rgba(255 255 255 / 0.5)` | `--color-accent-fg-line-hover` | unchanged |
| Sign-out background on hover | `rgba(255 255 255 / 0.12)` | `--color-accent-fg-hover-bg` | unchanged |
| 12 places of secondary text in `globals.css` | `--color-text-muted` | `--color-text-secondary` | 5.88:1 to 7.21:1 (today 2.47:1 to 3.02:1) |
| Row subtitle `.row__s` (design system) | `--color-text-muted` | `--color-text-secondary`, set in `@layer app` | same |

Each of the last two rows is recorded in `PROMOTE.md` as "darker than the design system because
of contrast", so it can be undone if upstream darkens `--color-text-muted`.

## Classes

| Class | Change | Why |
|---|---|---|
| `row__d` (transfers page) | becomes `row__s` | Defined nowhere today (research, R13) |
| 31 app classes with `__` or `--` | kept; the class-name rule follows the design system's naming | Style check, owner's decision D1 (research, R7) |
| `row__main`, `row__t` | added to the contract test and the stand-in list | Used but not covered (FR-012) |
| `tabs`, `balance` and any other listed class without a use | removed from both lists | FR-012: no class the app does not use |

## Records

| Record | Content after 004 |
|---|---|
| `PROMOTE.md` | Version 1.2.5. Decisions of 2026-12-16. Products as the unit of the promotion threshold. The card pattern assessed by it. The two open upstream topics. The registration in `CONSUMERS.md`, due once this repository is public. No "Open gate" section. |
| Constitution | Version 1.1.0. Article V and "Quality gates" name `pnpm verify:design`. |
| `AGENTS.md` | Entry for agents, with links only. |
| `docs/known-e2e-failures.md` | Only the 11 rows of the phone layout. |
