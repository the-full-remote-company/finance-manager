# Implementation Plan: Design Foundation

**Branch**: one per pull request (see "Order of work") | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md) | **Status**: Approved on 2026-12-23

**Input**: Feature specification from `specs/010-design-foundation/spec.md`

## Summary

All 12 pages get one look, built from shared components in `packages/ui`. The overview also shows the
next twelve months.

Technical approach: the components bring their own style file, and values that the design system
lacks are defined in one block. The amounts of the twelve months come from one new read-only query,
which calls the existing calculation once per month. No database change, no new package.

## Technical Context

**Language/Version**: TypeScript 6.0 on Node.js 22 LTS, CSS with cascade layers

**Primary Dependencies**: Next.js 16, React 19, tRPC 11, next-intl, Tailwind CSS 4, `@tfrc/product` 1.2.5. Nothing is added. The chart and the icons need no library (R5, R7).

**Storage**: PostgreSQL 17, unchanged. Tests use separate databases, never `finance`.

**Testing**: Vitest for the calculation, the API and the components. Playwright with axe scans at 320, 390, 768 and 1280 pixels.

**Target Platform**: Self-hosted web app (PWA), current browsers, installed on phones.

**Project Type**: pnpm/Turborepo monorepo.

**Performance Goals**: Unchanged: first overview in under 2 seconds, month change in under 1 second on a phone (feature 001, SC-006). The twelve months load separately and never delay the summary.

**Constraints**: Content security policy unchanged. Offline reading unchanged. Existing amounts unchanged (FR-022).

**Scale/Scope**: 12 pages, 1 style file (1,343 lines) that gets shorter, 11 new shared components, 1 new API query, 2 changes in `packages/core`, about 20 existing test files to adapt, most of them only for class names.

## Constitution Check

*Checked before Phase 0 and again after Phase 1. Result of the second check: no violation.*

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | No table or policy changes. The new query uses `protectedProcedure` and gets a test that one workspace never sees another's amounts. |
| II. Money is integer minor units | Pass | Sums stay `bigint`. Lengths of bars are the only place where an amount becomes a fraction, and they are never shown as an amount (R6). Whole euros in the chart are rounded by `Intl.NumberFormat`, with a test. |
| III. Test-first | Pass | The order and the twelve months are in `packages/core`: test first, seen to fail, then code. Components get their tests in the same pull request. |
| IV. Accessibility | Pass, with one thin margin | Borders of fields reach 3.02:1 on white, 3:1 is required. A test measures it. The twelve months exist as a list. Keyboard and screen-reader passes are recorded in the pull requests for navigation and the list. |
| V. Design system | Pass | Exact version, no raw colour, nothing copied. Replacements: [design-system-needs.md](./design-system-needs.md). `PROMOTE.md` changes in the same commits. |
| VI. Domain logic is transport-agnostic | Pass | Order, twelve months and the most expensive month are decided in `packages/core`. The OpenAPI document is generated. |
| VII. Portability | Not affected | No service, no package. |
| VIII. Personal data | Pass | No new data. The offline copy of the new query falls under the existing rules for `dashboard.*`. |
| IX. Agents | Pass | Tests that describe the old look are changed, not removed, and listed in [contracts/components.md](./contracts/components.md). |

**Decision records (ADR)**: none. A new component, screen or query needs none.

**Human review**: the owner reviews pull requests 2 and 3 for the amounts. No existing calculation changes, but both touch the file that calculates.

## Project Structure

### Documentation (this feature)

```text
specs/010-design-foundation/
├── spec.md, design-system-needs.md, preview/
├── plan.md                  # This file
├── research.md              # Decisions R1 to R12
├── data-model.md            # Nothing stored: the twelve months and the states of the card
├── quickstart.md            # How to prove that it works
├── contracts/
│   ├── components.md        # Shared components, structure of the pages, tests to adapt
│   └── outlook.md           # The query for the twelve months
├── checklists/requirements.md
├── verification.md          # Recorded results, written during implementation
└── tasks.md                 # Created by /speckit-tasks, not by this plan
```

### Source Code (repository root)

```text
packages/core/src/dashboard/
├── aggregate.ts                     #      fixed order of categories and lines
└── outlook.ts                       # NEW  twelve months, most expensive month
packages/api/src/routers/dashboard.ts #     NEW query `outlook`; loading of the rows shared with `month`
packages/api/openapi/openapi.json    #      generated
packages/ui/src/
├── styles/components.css            # NEW  look of the shared components
├── Card, PageHeader, ListRow, FieldGroup, MonthNav, ViewSwitch,
│   Summary, ShareBar, OutlookChart, Notice, Icon .tsx   # NEW
└── Table, Modal, Name .tsx          #      new look, same behaviour
apps/web/
├── app/globals.css                  #      block of replacements; page layout only
├── app/(app)/_components/           #      shell, navigation, top bar; NEW outlook-card.tsx
├── app/(app)/**/page.tsx            #      built from the shared components
├── app/(auth)/layout.tsx            # NEW  name of the app and the card
├── lib/format-month.ts              # NEW  one way to write a month
├── lib/use-planning-month.ts        # NEW  month and view, today written three times
├── lib/use-outlook.ts               # NEW  loading and states of the twelve months
├── lib/pages.ts, messages/de.json   #      "Übersicht", an icon per page, new texts
└── tests/e2e/feature-010-*.spec.ts  # NEW
PROMOTE.md                           #      components, classes, replacements
```

**Structure Decision**: Styles of shared components move next to them. `globals.css` keeps the
replacements, the app shell and the arrangement of pages (R1).

## Order of work

Each pull request starts after the previous one is merged, in a thread of its own with a clean context
(owner, 2026-12-23). Everything a thread needs stands in this folder.

| # | Content | Requirements |
|---|---|---|
| 0 | Specification and plan (pull request 5) | |
| 1 | Replacements, `Icon`, `Card`, `PageHeader`, `Notice`, navigation, top bar, skip link | FR-001 to FR-009 |
| 2 | `Summary`, `ShareBar`, `MonthNav`, `ViewSwitch`, `ListRow`, fixed order; overview and plan | FR-010 to FR-012, FR-014 |
| 3 | `packages/core` and API for the twelve months, chart and list | FR-013, FR-024 to FR-030 |
| 4 | `FieldGroup`; commitments (list, new, edit), transfers | FR-014, FR-015, FR-017 |
| 5 | Accounts, categories, data management, dialogs, sign in, register, confirm; removal of unused styles, final comparison | FR-016, SC-001 to SC-008 |

FR-018 to FR-023 and FR-031 to FR-035 apply to every pull request.

**Between the pull requests**, pages that are not done yet have the new navigation and the old
content. That is usable, but it looks unfinished until number 5.

## Known limits

- **Smoothed amounts and single-month amounts.** Today, "Geglättet" uses an amount for a single month only in that month, not in the other months of the same period. Example: a quarterly 300 € set to 600 € once gives 200 €, 100 €, 100 € instead of three times 200 €. The chart shows the same amounts as the summary (FR-026), so it shows this error too. The repair changes existing amounts, which FR-022 forbids here. It needs a specification of its own (R4).
- **First opening in a new month**: the offline copy can show last month's twelve months once, until the new answer has arrived. The overview behaves the same way today.
- **Safari and Firefox** are not part of the automated tests, as in feature 007. The owner's own phone is the test for them.
- **Preview and texts**: where an image shows a label that differs from today's text and no requirement names it, today's text stays.

## Complexity Tracking

No violation to justify.
