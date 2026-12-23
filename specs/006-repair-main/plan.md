# Implementation Plan: Repair `main`

**Branch**: one per pull request (see tasks), first `006-formatting` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-repair-main/spec.md`

## Summary

Three pages can show figures of another month, a shortfall looks like a surplus, and checks are red
for reasons that hide new problems.

Technical approach: every answer is filed under its own month, and each page reads only the entry of
the selected month. One hook and one small component do this for all three pages. Sign and direction
are taken from the stored figures. Tests that look for old screens are adapted, four packages are
updated, 22 files are formatted, and the combined check is split into separate ones. No database
change, no new package, no changed calculation.

## Technical Context

**Language/Version**: TypeScript 6.0 on Node.js 22 LTS

**Primary Dependencies**: Next.js 16, React 19, tRPC 11, next-intl 4. None is added. Four indirect packages are updated (research, R7).

**Storage**: PostgreSQL 17, unchanged.

**Testing**: Vitest for the filing rules and the formatting of amounts, Playwright against a real database with delayed and blocked answers, at a phone and a desktop size.

**Target Platform**: Self-hosted web app (PWA), current browsers.

**Project Type**: pnpm/Turborepo monorepo.

**Performance Goals**: As today. A month loaded in advance appears in under 1 second on a phone, which an existing test checks.

**Constraints**: The scroll position must not change, which no working test checks today (research, R2). Offline use stays as it is. No new accessibility finding.

**Scale/Scope**: 5 pages, 1 hook, 1 component, 2 style rules, 12 test files adapted or added, 1 workflow.

## Constitution Check

*Checked before Phase 0 and again after Phase 1. Result of the second check: no violation.*

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | No table, query or policy changes. The isolation tests stay untouched. |
| II. Money is integer minor units | Pass | No calculation changes. Cents become a decimal number only when they are displayed, as today. |
| III. Test-first | Pass, binding for the order of work | Each defect of User Stories 1 to 3 starts with a commit that contains only failing tests. |
| IV. Accessibility | Pass, with a known dependency | New texts reach at least 4.5:1 (lowest value 5.44:1). Loading is announced. Direction and shortfall no longer depend on colour. The page scans that fail today because of contrast stay red until 004. |
| V. Design system | Pass | Only values of the design system. One new app style in the recorded `.cl-*` group and one rule for the red card. `PROMOTE.md` is updated in the same commit if a record becomes outdated. |
| VI. Domain logic is transport-agnostic | Pass | No business rule is added to the web app. Moving through months now uses `packages/core` instead of three copies. |
| VII. Portability | Not affected | No service, no provider. |
| VIII. Personal data | Pass | Nothing is logged. |
| IX. Agents | Pass | No check, rule or test is weakened. Every changed test still checks what it checked before (research, R10). |

**Decision record (ADR)**: not required. No package is added or removed, and no service, database
pattern or transport changes.

**Human review**: required for pull request 4, because it touches the function that limits password
attempts. Strongly recommended for pull request 2, because it changes how money is displayed.

## Project Structure

### Documentation (this feature)

```text
specs/006-repair-main/
├── spec.md
├── plan.md                  # This file
├── research.md              # Decisions R1–R12
├── data-model.md            # States of a month, fields that become visible
├── quickstart.md            # How to prove that it works
├── contracts/
│   ├── month-display.md     # What the pages show in each state
│   └── checks.md            # Names and expected results of the checks
├── checklists/
│   └── requirements.md
├── verification.md          # Recorded results, written during implementation
└── tasks.md                 # Created by /speckit-tasks, not by this plan
```

### Source Code (repository root)

```text
apps/web/
├── lib/use-month-figures.ts                 # NEW  files answers by month, gives one of three states
├── lib/format-balance.ts                    # NEW  amount of a card, with its sign
├── app/(app)/_components/month-content.tsx  # NEW  status line, figures, reserved height
├── app/(app)/dashboard/page.tsx             #      uses both, title, "Fehlbetrag"
├── app/(app)/plan/page.tsx                  #      uses both, "Fehlbetrag"
├── app/(app)/transfers/page.tsx             #      uses the hook and the component
├── app/(app)/commitments/page.tsx           #      deadline and description
├── app/(app)/commitments/[id]/page.tsx      #      stored direction in both histories
├── app/globals.css                          #      `.cl-detail`, label on the red card
├── messages/de.json                         #      two texts
└── tests/
    ├── unit/month-figures.test.ts           # NEW  all orders of arrival
    ├── unit/format-balance.test.ts          # NEW
    ├── e2e/feature-006-selected-month.spec.ts   # NEW  three pages, written first
    ├── e2e/feature-006-direction.spec.ts        # NEW  shortfall, income; written first
    ├── e2e/feature-006-commitment-list.spec.ts  # NEW  long description, written first
    └── e2e/{us2,us6,us7,us8,us9,feature-003-commitments}…   # adapted to the current screens

packages/api/
├── src/middleware/rate-limit.ts             #      declared type
└── tests/data-rights-delete.test.ts         #      limit for wrong passwords

pnpm-workspace.yaml, pnpm-lock.yaml          #      four packages
package.json                                 #      script `lint:code`
.github/workflows/ci.yml                     #      five separate jobs
docs/known-e2e-failures.md                   # NEW  remaining failures with causes
README.md                                    #      link and script
```

In addition, 22 files are formatted in a pull request of their own.

**Structure Decision**: The existing layout fits. Showing the selected month is a matter of the web
app and stays in `apps/web`.

## Order of work

Four pull requests. Each is useful alone and starts after the previous one is merged:

| # | Content | Why here |
|---|---|---|
| 1 | Formatting of 22 files, nothing else | Keeps the following changes readable. Quick to review. |
| 2 | User Stories 1 and 2: selected month, shortfall, direction | Wrong statements about money |
| 3 | User Story 3: deadline, description, title | Makes 10 failing runs reach the next step or pass |
| 4 | User Story 4: tests, packages, code check, separate checks, list | The list can only be complete at the end |

## Known limits

- **`main` stays partly red**: the style check until 004, and the end-to-end check until 004 and the phone layout are done.
- **The planning period itself.** If the app cannot load which months exist, the three pages stay empty, as today. No month is selected then, so no wrong figure can appear.
- **Transfers offline.** Transfers are not stored for offline use. The page will say so instead of staying blank.
- **The month on the transfers page** is still written as `2026-12`. That belongs to the design foundation.

## Complexity Tracking

No violation to justify.
