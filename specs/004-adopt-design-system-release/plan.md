# Implementation Plan: Adopt the Current Design System Release

**Branch**: one per pull request (see "Order of work"), all from `004-adopt-design-system-release` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-adopt-design-system-release/spec.md`

## Summary

The app uses design system 1.1.0. Its own checker never runs in CI. Six raw colours have
slipped in, and secondary text is too faint to read.

Technical approach: both packages move to `@tfrc/product` 1.2.5. A small script runs the
checker that comes with it, never a downloaded one, on the whole repository, and a warning fails
it. The constitution is amended first so that it asks for exactly that. The app's styles move into
the layer the design system provides. The top bar takes its colours from the new tokens.
Secondary text uses the next darker design-system colour. The typefaces are served from the app
itself. Drop-down lists and multi-line fields get the field style from the release. Labels for
screen readers are hidden again. No database change, no change to calculations or data.

## Technical Context

**Language/Version**: TypeScript 6.0 on Node.js 22 LTS, CSS with cascade layers

**Primary Dependencies**: Next.js 16, Tailwind CSS 4, `@tfrc/product` 1.1.0 → 1.2.5 (brings `@tfrc/foundation` 1.2.3). Added: `@fontsource/bricolage-grotesque`, `@fontsource/ibm-plex-sans`, `@fontsource/jetbrains-mono`, pinned exactly (research, R9; decision record 0014).

**Storage**: PostgreSQL 17, unchanged. Screenshots use a separate test database, never `finance`.

**Testing**: The design system's checker through `pnpm verify:design`, Stylelint, the class contract test (Vitest), Playwright end-to-end tests with axe scans at phone and computer size, and a one-time screenshot script that is not committed.

**Target Platform**: Self-hosted web app (PWA), current browsers, offline reading.

**Project Type**: pnpm/Turborepo monorepo.

**Performance Goals**: Text is readable before the typefaces arrive (`font-display: swap`). The six font files are loaded only for the characters a page uses.

**Constraints**: Content security policy unchanged (`font-src 'self'`). Offline use unchanged, now with the typefaces. Only the changes named in the spec are visible. At computer width nothing that fits on one line today wraps or is cut off (FR-027).

**Scale/Scope**: 1 style file (641 lines), 2 package manifests, 1 workflow, 2 scripts, 1 contract test, 2 decision records, 1 constitution amendment, 2 tracking and entry files, 12 screens at 2 widths.

## Constitution Check

*Checked before Phase 0 and again after Phase 1. Result of the second check: no violation. One
article is amended through its own procedure.*

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Not affected | No table, query or policy changes. |
| II. Money is integer minor units | Not affected | No calculation changes. Amounts keep their tabular figures and stay on one line. |
| III. Test-first | Pass | Nothing here costs money or leaks data. The new checker script is still written against failing fixtures first (raw colour, warning, missing install), and the hidden labels and the typefaces get end-to-end checks before the fix. |
| IV. Accessibility | Pass, with a recorded gap | Secondary text reaches 5.88:1 to 7.21:1 and the user name 5.24:1 (research, R8, R3). Hidden labels are hidden again and still announced. The 30 contrast runs must pass. Borders of controls stay below 3:1, because the release has no value for them. That gap is recorded, not claimed as fixed. Keyboard and screen-reader passes: no new interactive pattern. |
| V. Design system | Pass, amended | Exact pins at 1.2.5, no raw colour, no exception, the layer order the design system prescribes, no copied CSS. The command the article names is replaced by the safe one through decision record 0013, version 1.1.0, merged before the check changes (research, R5). |
| VI. Domain logic is transport-agnostic | Not affected | No business rule moves. |
| VII. Portability | Pass | The typefaces come from npm packages and are served by the app. No font service at build time or at runtime (research, R9). |
| VIII. Personal data | Pass | Screenshots use made-up data in a separate database and are never committed. No font request reaches a third party. |
| IX. Agents | Pass | The design-system check becomes real and stricter. The one rule that becomes looser, the class-name pattern, was decided by the owner and recorded in the spec (FR-010), not changed on my own. |

**Decision records (ADR)**:
- `0013-run-the-installed-design-system-checker.md`: amendment of Article V and of "Quality gates".
- `0014-self-hosted-typefaces-from-fontsource.md`: three packages are added.

**Human review**: no pull request changes a monetary calculation, a row-level policy or an
authentication path. The owner reviews pull request 1, which amends the constitution.

## Decision of the owner

**D1. The 46 class-name findings** (research, R7), decided on 2026-12-18: the class-name rule
follows the design system's naming (`row__main`, `btn--primary`). The spec was changed for it
(FR-010, SC-003). No class is renamed.

## Project Structure

### Documentation (this feature)

```text
specs/004-adopt-design-system-release/
├── spec.md
├── plan.md                  # This file
├── research.md              # Decisions R1–R16
├── data-model.md            # What replaces what: tokens, colours, classes
├── quickstart.md            # How to prove that it works
├── contracts/
│   ├── checks.md            # `pnpm verify:design`: what it runs, when it fails
│   └── styles.md            # Layer order, typefaces, fields, hidden labels, line rule
├── checklists/
│   └── requirements.md
├── verification.md          # Recorded results, written during implementation
└── tasks.md                 # Created by /speckit-tasks, not by this plan
```

### Source Code (repository root)

```text
.specify/memory/constitution.md        #      Article V and quality gates, version 1.1.0
decisions/
├── 0013-run-the-installed-design-system-checker.md   # NEW
└── 0014-self-hosted-typefaces-from-fontsource.md     # NEW
AGENTS.md                              # NEW  entry for agents: constitution, workflow, checks
.stylelintrc.json                      #      class-name pattern of the design system
CLAUDE.md                              # NEW  one line: see AGENTS.md
PROMOTE.md                             #      decisions, open topics, registration later
package.json                           #      script `verify:design`
.github/workflows/ci.yml               #      job "Design system contract" without npx
scripts/
├── verify-design.mjs                  # NEW  runs the installed checker three times
└── verify-design-system.mjs           #      only copied CSS and class existence
apps/web/
├── package.json                       #      @tfrc/product 1.2.5, three @fontsource packages
├── app/globals.css                    #      layers, fonts, @source, tokens, secondary text
├── app/(app)/transfers/page.tsx       #      row__d → row__s
└── tests/e2e/feature-004-*.spec.ts    # NEW  hidden labels, typefaces, no foreign requests
packages/ui/
├── package.json                       #      @tfrc/product 1.2.5
└── tests/design-system-contract.test.ts   #  class list from a search of the markup
pnpm-lock.yaml
docs/known-e2e-failures.md             #      30 contrast rows removed
```

**Structure Decision**: The existing layout fits. Styles stay in the one style file of the web app.
The checker script sits next to the other check scripts in `scripts/`.

## Order of work

Five pull requests. Each is useful alone and starts after the previous one is merged:

| # | Content | Why here |
|---|---|---|
| 1 | Records: decision record 0013, constitution 1.1.0, `AGENTS.md` and `CLAUDE.md` (FR-021, FR-024) | The amendment must be merged no later than the check changes |
| 2 | User Story 1: release 1.2.5, layer order, top bar, `pnpm verify:design` in CI, stand-in and contract test, `PROMOTE.md` (FR-001 to FR-008, FR-011, FR-012, FR-022, FR-023, FR-025) | The design-system check becomes real and green. Screenshots: the layer change is the riskiest step |
| 3 | Style check: blank lines, order, the class-name pattern in `.stylelintrc.json` (FR-010) | Makes the style check green. Screenshots must show no difference |
| 4 | User Story 2: secondary text, user name, row subtitle, list of known failures (FR-013 to FR-015, FR-026) | Makes the 30 contrast runs pass. Screenshots |
| 5 | User Story 3: typefaces with decision record 0014, multi-line field spacing, hidden labels, named sizes, `row__d`, line rule (FR-016 to FR-020, FR-027) | The most visible change comes last, on top of a green base. Screenshots |

"Before" screenshots are taken once on `main` before pull request 2, and again after each merge
as the new base.

## Known limits

- **`main` stays partly red** after 004: the 11 end-to-end runs of the phone layout (next specification).
- **Borders of controls** stay below 3:1 until the design system offers a darker border value.
- **Scans that run again**: once contrast passes, a scan may reach a finding it never got to. If one appears, it is reported and gets its own specification. It is not fixed in passing (FR-026).
- **Locally**, the leftover worktree `.claude/worktrees/cranky-colden-07ba29` makes the checker report each finding twice until the owner deletes it.
- **Registration upstream** and the two upstream topics wait until this repository is public.

## Complexity Tracking

No violation to justify. The amendment of Article V follows its own procedure (decision record
0013).
