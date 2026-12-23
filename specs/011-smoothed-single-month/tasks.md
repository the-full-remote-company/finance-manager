---
description: "Task list for 011-smoothed-single-month"
---

# Tasks: Spread the amount of a single month in the smoothed view

**Input**: Design documents from `/specs/011-smoothed-single-month/`

**Prerequisites**: [plan.md](./plan.md) (approved on 2026-12-23), [spec.md](./spec.md) (approved on 2026-12-23), [research.md](./research.md), [quickstart.md](./quickstart.md)

**Tests**: Required and written first (FR-007, constitution, Article III).

**Organization**: Grouped by user story, delivered in one pull request.

## Rules for all phases

- Pushing and opening the pull request happen only with the owner's go-ahead. Only the owner merges.
- The database `finance` is not used.
- No existing test is changed (SC-003).
- Results are recorded in `specs/011-smoothed-single-month/verification.md`.

## Phase 1: Failing tests

- [X] T001 [P] [US1] Add tests to `packages/api/tests/dashboard-month.test.ts`: a quarterly expense, reserve and income with a single amount, a yearly commitment whose due month is before the 24 months, a removed amount and an amount of 0 €, each in both views (FR-001, FR-003, FR-005, FR-006)
- [X] T002 [P] [US1] Add tests to `packages/core/tests/dashboard/aggregate.test.ts`: generated single amounts add up exactly for quarterly, half-yearly and yearly commitments, a contract that ends early, two periods in a row, a normal amount that changes within the period (FR-002, SC-001)
- [X] T003 [US2] Add tests for a leftover amount to both files, including that it is still listed, can be removed and counts again when the due month is moved back (FR-004)
- [X] T004 [P] [US1] Create `apps/web/tests/e2e/feature-011-smoothed-single-month.spec.ts`: enter a single amount in the form, compare the next month in the overview and the monthly plan, with the accessibility scan (FR-008)
- [X] T005 Run the new tests, confirm that they fail only for the reasons in the specification, record which ones pass already, and commit them (FR-007)

## Phase 2: User Story 1 - A changed charge is spread over its whole period (Priority: P1) 🎯 MVP

- [X] T006 [US1] Remove the filter on the requested month from the query for single amounts in `packages/api/src/routers/dashboard.ts` (research, R1)

## Phase 3: User Story 2 - A leftover amount does not count (Priority: P2)

- [X] T007 [US2] In `resolveLine` in `packages/core/src/dashboard/aggregate.ts`, ignore single amounts if the period starts before the commitment (research, R2)

## Phase 4: Proof and pull request

- [X] T008 Run all local checks against a separate database, end-to-end tests and production build included. Confirm that `packages/api/openapi/openapi.json` does not change. Record the results
- [X] T009 With the owner's go-ahead: push the branch and open the pull request, with the articles it touches
- [ ] T010 Follow the twelve checks on GitHub and solve what fails without weakening a check
- [ ] T011 Record the results, set the status in `spec.md` to implemented and mark the finished tasks

## Phase 5: After the merge

- [ ] T012 Have the plan of feature 010 adapted to the corrected rule

## Order

T001 to T004 → T005 → T006 → T007 → T008 → T009 → T010 → T011 → merge by the owner → T012

T006 and T007 are committed together, because T006 alone makes the second error bigger.
