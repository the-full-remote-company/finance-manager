# Implementation Plan: Spread the amount of a single month in the smoothed view

**Branch**: `claude/project-thread-q7hqnl`, from `origin/main` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/011-smoothed-single-month/spec.md`

## Summary

The summary of a month loads all single amounts instead of only those of the requested month. The
calculation ignores a single amount in a month in which nothing is due. Two source files change, by a
few lines each.

## Technical Context

**Language/Version**: TypeScript 6.0.3, Node.js 22

**Primary Dependencies**: None added, removed or updated.

**Storage**: PostgreSQL 17, unchanged. No migration, and no stored row changes.

**Testing**: Vitest for `packages/core` and `packages/api`, Playwright for the end-to-end test.

**Target Platform**: Web app, self-hosted.

**Project Type**: pnpm/Turborepo monorepo.

**Constraints**: Amounts are whole cents. The interface description must not change.

**Scale/Scope**: 2 source files, 3 test files.

## The change

1. `packages/api/src/routers/dashboard.ts`: the query for `amount_overrides` loses its filter on the
   requested month (research, R1).
2. `packages/core/src/dashboard/aggregate.ts`, `resolveLine`: in the smoothed view, single amounts are
   passed on only if the period does not start before the commitment (research, R2).

`smoothedShareForMonth` and `allocate` stay as they are. They already divide exactly to the cent.
`transfers.month` keeps its filter, because it uses cash amounts only.

## Tests

| Requirement | Test | Today |
|---|---|---|
| FR-001, FR-003, FR-006 | API: quarterly 300 €, once 600 €, the month before to the month after the next due month, both views | fails in "Geglättet" |
| FR-005 | API: the same for a reserve and an income, and a yearly commitment whose due month is before the 24 months | fails |
| FR-004 | Core and API: a leftover amount in the start month counts in neither view | fails |
| FR-002, SC-001 | Core: generated amounts for all three rhythms add up to the charge | passes, protects the rule |
| Story 1, scenario 3, and edge cases | API: removed amount, 0 €. Core: contract ends early, two periods in a row, normal amount changes | partly |
| Story 2, scenarios 2 and 3 | API: the leftover amount is still listed, and counts again when the due month is moved back | partly |
| FR-008, Story 1, scenario 7 | End-to-end: enter the amount in the form, then compare the next month in the overview and the monthly plan | fails |

## Constitution Check

_Checked before Phase 0 and again after Phase 1. Result of the second check: no violation._

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | The query still runs in the session of the workspace, and row level security limits its rows. The table has its leak test. |
| II. Money is integer minor units | Pass | The shares come from the existing exact division. A test proves that they add up to the charge. |
| III. Test-first | Pass | The failing tests are the first commit after the documents and are seen to fail for the stated reason. |
| IV. Accessibility | Pass | No new element. The end-to-end test includes the accessibility scan. |
| V. Design system | Not affected | No style changes. |
| VI. Domain logic is transport-agnostic | Pass | The rule about due months stays in `packages/core`. The API only loads rows. The interface description stays the same. |
| VII. Portability | Not affected | No service and no special database feature. |
| VIII. Personal data | Pass | Nothing new is stored or logged. |
| IX. Agents | Pass | No existing test is changed. |

**Decision record (ADR)**: not required for a correction within existing boundaries.

## Project Structure

```text
specs/011-smoothed-single-month/
├── spec.md
├── plan.md                  # This file
├── research.md              # Decisions R1–R5
├── quickstart.md            # How to prove that it works
├── checklists/requirements.md
├── verification.md          # Recorded results, written during implementation
└── tasks.md

packages/api/src/routers/dashboard.ts
packages/api/tests/dashboard-month.test.ts
packages/core/src/dashboard/aggregate.ts
packages/core/tests/dashboard/aggregate.test.ts
apps/web/tests/e2e/feature-011-smoothed-single-month.spec.ts
```

No data model and no contracts folder: neither the data nor the interface changes.

## Order of work

One pull request with three commits: the documents, the failing tests, the two corrections. The second commit
is red on purpose. Only the finished branch has to be green.

## Known limits

- **The list of commitments** shows the single amount of the current month even if nothing is due in
  it. This is not one of the two views, so it stays as it is and is a finding for later.
- **Feature 010** describes today's behaviour in its plan. It has to be adapted after the merge.

## Complexity Tracking

No violation to justify.
