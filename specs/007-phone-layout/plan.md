# Implementation Plan: Phone Layout

**Branch**: one per pull request (see "Order of work"), the first is `007-phone-layout` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md) | **Status**: Approved on 2026-12-19. Addition of 2026-12-21 approved on 2026-12-21 (FR-032).

**Input**: Feature specification from `specs/007-phone-layout/spec.md`

## Summary

Below 1024 pixels, the side navigation opens from a menu button, and the top bar always names the
open page. Below 768 pixels, the cards, rows, lists and tables get a structure that gives names
their own line. From 1024 pixels on, nothing visible changes.

Technical approach: the same page for all widths, arranged by style rules. There is no second
version for phones and no detection of the device. Only two things need code: opening and closing
the navigation, and showing a shortened name completely. No database change, no API change, no new
package.

**Addition of 2026-12-21 (FR-032)**, part of pull request 1: the form for a new commitment waits for
its accounts and categories before it can be sent. One page changes,
`apps/web/app/(app)/commitments/new/page.tsx`. No new component, text, class or server change
([research.md](./research.md), R14). The verdicts of the Constitution Check stay the same: the new
test fails first (III), the button says in words why it cannot be pressed (IV), and the button and
its disabled look come from the design system (V).

## Technical Context

**Language/Version**: TypeScript 6.0 on Node.js 22 LTS, CSS with cascade layers

**Primary Dependencies**: Next.js 16, React 19, next-intl, Tailwind CSS 4, `@tfrc/product` 1.2.5. Nothing is added.

**Storage**: PostgreSQL 17, unchanged. Tests and screenshots use `finance_004` and `finance_004_it`, never `finance`.

**Testing**: Playwright with axe scans, at the widths of FR-027. Vitest for the page names and for the shared components. Pixel comparison for the computer layout with the means of Playwright.

**Target Platform**: Self-hosted web app (PWA), current browsers, installed on phones.

**Project Type**: pnpm/Turborepo monorepo.

**Performance Goals**: Unchanged: first dashboard in under 2 seconds, month change in under 1 second on a phone (feature 001, SC-006).

**Constraints**: Content security policy unchanged. Computer layout unchanged to the pixel at 1024 and 1280 (FR-024). Design system values are used, never redefined.

**Scale/Scope**: 12 pages, 1 style file (697 lines), 2 new components, about 10 changed components and pages, 1 new end-to-end file, 3 existing ones adapted.

## Constitution Check

*Checked before Phase 0 and again after Phase 1. Result of the second check: no violation.*

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Not affected | No table, query or policy changes. |
| II. Money is integer minor units | Not affected | No amount is calculated or formatted differently. Amounts only get more room. |
| III. Test-first | Pass | No money logic, no data access. The spec still demands that each layout test first fails for the right reason (FR-027). The sign-out function is moved, not changed. |
| IV. Accessibility | Pass, with a recorded gap | Below 1024 pixels all targets reach 44 pixels, and every page has a title. The navigation is a new interactive pattern, so a keyboard and a screen-reader pass are recorded in the pull request. The gap: small targets on a computer remain (spec, "Out of scope"). It exists today and is not claimed as fixed. |
| V. Design system | Pass | Only its tokens, no raw colour, no copied CSS, no redefined value. New components live in `packages/ui` or the app shell. `PROMOTE.md` is updated in the same commit. |
| VI. Domain logic is transport-agnostic | Not affected | No business rule moves. |
| VII. Portability | Not affected | No service, no package. |
| VIII. Personal data | Pass | Screenshots use made-up data and are not committed. |
| IX. Agents | Pass | Three existing tests are adapted and keep what they check (contracts/navigation.md, "Existing tests"). One assertion of feature 006 is replaced, as the spec demands (FR-028). |

**Decision records (ADR)**: none. No package, service or pattern that the constitution reserves.

**Human review**: no monetary calculation, row-level policy or authentication path changes.

## Project Structure

### Documentation (this feature)

```text
specs/007-phone-layout/
├── spec.md
├── ux-review.md             # Check against UX guidance, with sources
├── plan.md                  # This file
├── research.md              # Decisions R1–R13
├── data-model.md            # No stored data: the states of the screen
├── quickstart.md            # How to prove that it works
├── contracts/
│   ├── layout.md            # Widths, and the structure of every component
│   └── navigation.md        # Top bar, menu, page names, existing tests
├── checklists/requirements.md
├── screens/                 # Comparison before/after; images are not committed
├── verification.md          # Recorded results, written during implementation
└── tasks.md                 # Created by /speckit-tasks, not by this plan
```

### Source Code (repository root)

```text
apps/web/
├── app/globals.css                          #      structure below 64rem and 48rem
├── app/(app)/layout.tsx                     #      uses the new shell
├── app/(app)/_components/
│   ├── app-shell.tsx                        # NEW  holds whether the menu is open
│   ├── app-topbar.tsx                       #      menu button, name of the page
│   ├── app-nav.tsx                          #      same list; on phones also user and sign-out
│   └── account-actions.tsx                  # NEW  user name and sign-out, taken from the top bar
├── app/(app)/dashboard, plan, transfers     #      structure, names, title of the plan
├── app/(app)/commitments                    #      entry as one target
├── app/(app)/commitments/new, [id]          #      way back, complete long name
├── app/(app)/settings/accounts, categories  #      actions below the name
├── lib/pages.ts                             # NEW  one list of pages: address, name, group
├── messages/de.json                         #      "Menü" and the label of the way back
└── tests/
    ├── e2e/feature-007-*.spec.ts            # NEW  layout, navigation, names
    ├── e2e/feature-003-shell, feature-003-plan, feature-006-commitment-list  # adapted
    ├── support/layout.ts                    # NEW  finds what is cut off, wraps or is too small
    └── unit/pages.test.ts                   # NEW
packages/ui/
├── src/Name.tsx                             # NEW  one line; shows itself completely on request
├── src/Table.tsx                            #      stacked on phones, with explicit roles
└── tests/name.test.tsx, table.test.tsx
PROMOTE.md                                   #      new component and classes
docs/known-e2e-failures.md                   #      rows removed as they pass
.gitignore                                   #      screens/out of this feature
```

**Structure Decision**: The existing layout fits. Styles stay in the one style file, next to the
component they belong to.

## Order of work

Three pull requests, each in a session of its own with a clean context. Each is useful alone and
starts after the previous one is merged:

| # | Content | Why here |
|---|---|---|
| 1 | Spec and plan. User Story 2: shell, menu, page names, way back, skip link, title of the plan (FR-009 to FR-011, FR-013 to FR-017) | Gives every page the full width. Everything else needs it |
| 2 | User Stories 1 and 3: dashboard, plan, commitment list, complete names, month stays visible (FR-003 to FR-008, FR-012, FR-018 to FR-020) | The main use. The 11 known failures should pass after this |
| 3 | User Story 4: transfers, accounts, categories, editing, dialogs (FR-021 to FR-023), list of known failures, final comparison (FR-030, FR-031) | The remaining pages |

FR-001, FR-002 and FR-024 to FR-029 apply to every pull request. The tests of FR-027 grow with
each one: each covers the pages it repairs, with an accessibility scan at phone size (FR-029). The pixel
comparison at 1024 and 1280 pixels runs in each, against images taken on `main` before the first.

## Known limits

- **Safari and Firefox** are not part of the automated tests, which run in Chromium. Before the last pull request, the owner's own phone is the test for them (quickstart, step 6).
- **A shorter month**: if the new month has fewer entries, the page can be too short for the old scroll position. The browser then moves to the end. This is so today as well.
- **The look** stays as it is until the design foundation.
- **Very long lists** stay long (spec, "Out of scope").

## Complexity Tracking

No violation to justify.
