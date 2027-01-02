# Implementation Plan: Budget, transfers between own accounts and standing orders

**Branch**: `feature/014-budget-and-standing-orders`, one branch per pull request into it | **Date**: 2027-01-02 | **Spec**: [spec.md](./spec.md) | **Status**: Approved on 2027-01-02

**Input**: Feature specification from `specs/014-budget-and-standing-orders/spec.md`

## Summary

Accounts get an owner, expenses a payment method, and shared accounts shares. Umbuchungen are a new kind
of entry. From these, one new calculation in `packages/core` derives all standing orders of a month.
It runs for the chosen month and the month before, and the difference is the list of changes.

Nothing calculated is stored. The sums of the overview and the monthly plan do not use any of the new
data except "Altersvorsorge". No new package, no new service.

## Technical Context

**Language/Version**: TypeScript 6.0 on Node.js 22 LTS

**Primary Dependencies**: Next.js 16, React 19, tRPC 11, Drizzle 0.45, next-intl, `@tfrc/product`. Nothing is added.

**Storage**: PostgreSQL 17. 5 new tables, 5 new columns, 1 new type. Tests use separate databases, never `finance`.

**Testing**: Vitest (core, API, isolation, components), Playwright with axe scans on phone and computer.

**Target Platform**: The online app (Vercel, Neon) and self-hosted, as today.

**Project Type**: pnpm/Turborepo monorepo.

**Performance Goals**: As for the overview: month change in under 1 second. One request loads everything for the page.

**Constraints**: Existing totals unchanged (FR-025). The previous version works with the changed database (FR-027).

**Scale/Scope**: 2 pages replaced or changed heavily, 3 new forms, 6 pages changed slightly, 3 new API routers, about 20 test files that create entries or use the old names.

## Constitution Check

*Checked before Phase 0 and again after Phase 1. Result of the second check: no violation caused by this feature, one existing gap.*

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | Every new table has `workspace_id`, forced row level security, a policy and a leak test. References contain the workspace, so they cannot point to another household. |
| II. Money is integer minor units | Pass | Monthly amounts are added as whole twelfths of a cent in `bigint` and rounded up once (R1). Dividing between people loses and invents nothing, and a test proves it. |
| III. Test-first | Pass | Everything in `packages/core`, every migration and every leak test: test first, seen to fail, then code. |
| IV. Accessibility | Pass | Kinds of change are words. Keyboard and screen-reader passes for the page, the shares dialog and the forms are recorded in their pull requests. |
| V. Design system | Pass | Only tokens. The third fill of the summary bar is a new need and is listed in `PROMOTE.md`. |
| VI. Domain logic is transport-agnostic | Pass | Contributions, changes, shares and the next due month are decided in `packages/core`. The OpenAPI document is generated. |
| VII. Portability | Not affected | Standard PostgreSQL. |
| VIII. Personal data | Pass | A person is only a name, and a nickname is enough. Export and deletion include all new tables. |
| IX. Agents | Pass | Tests with old names are changed, not removed. |

**Existing gap**: the constitution requires a request limit for every change. Today only signing in,
registration, the confirmation link and deleting the account have one. The new changes behave like
the existing ones. The gap needs its own specification.

**Decision records (ADR)**: none. No package, service, access pattern or transport changes.

**Human review**: required for pull requests 2, 5 and 6, because they change or add calculations of
money, and for 3 to 5, because they add policies for new tables.

## Project Structure

### Documentation (this feature)

```text
specs/014-budget-and-standing-orders/
├── spec.md, preview/, checklists/
├── plan.md                    # This file
├── research.md                # Decisions R1 to R10
├── data-model.md              # Tables, columns, rules, conversion
├── quickstart.md              # How to prove that it works
├── contracts/
│   ├── calculation.md         # Contributions, standing orders and changes, with examples
│   └── api.md                 # New and changed queries and errors
├── verification.md            # Recorded results, written during implementation
└── tasks.md                   # Created by /speckit-tasks, not by this plan
```

### Source Code (repository root)

```text
packages/core/src/
├── money/allocate-by-weights.ts          # NEW  divides an amount by shares
├── projection/period-charge.ts           # NEW  moved out of aggregate.ts, same behaviour
├── contributions/                        # NEW  amount to be shared, contributions, check of shares
├── standing-orders/                      # NEW  orders of a month, changes, averages per account
├── transfers/                            #      removed with the old page
└── dashboard/aggregate.ts, outlook.ts    #      Altersvorsorge
packages/db/
├── src/schema/people.ts, transfers.ts, shares.ts   # NEW
├── src/schema/accounts.ts, commitments.ts          #      new columns
└── migrations/0008 …                               # NEW  one per pull request that needs one
packages/api/src/routers/
├── people.ts, shares.ts, standing-orders.ts        # NEW
├── transfers.ts                          #      becomes the Umbuchungen; old query removed
└── accounts, commitments, dashboard, dataRights .ts
packages/ui/src/Summary.tsx, ShareBar.tsx #      fifth amount and third fill
apps/web/
├── app/(app)/transfers/                  #      "Daueraufträge"; NEW new/ and [id]/ for Umbuchungen
├── app/(app)/commitments/                #      names, payment method, "Kosten trägt"
├── app/(app)/settings/accounts/          #      owners, people, shares
├── app/(app)/dashboard, plan             #      Altersvorsorge
├── sw.ts                                 #      standing orders readable offline
└── messages/de.json
```

**Structure Decision**: The addresses `/commitments` and `/transfers` stay, as do the names in the
code. Only what users read changes (R8).

## Order of work

Building starts after the privacy fixes (013) and the repair of the unstable tests are in `main`. Each
pull request starts after the previous one is merged, in a thread of its own.

| # | Content | Requirements |
|---|---|---|
| 1 | Specification, plan and tasks; new names "Budget" and "Budgeteintrag" | FR-004 in part |
| 2 | "Altersvorsorge": column, calculation, form, overview, monthly plan | FR-005, FR-006 |
| 3 | People and owners of accounts | FR-001 to FR-003 |
| 4 | Payment method; Umbuchungen with their amounts over time | FR-007, FR-009 to FR-011 |
| 5 | Shares, "Kosten trägt" and the calculation of contributions | FR-012 to FR-015, FR-022, FR-032 |
| 6 | Page "Daueraufträge" with changes; conversion of old target accounts; old page and field removed | FR-004, FR-008, FR-016 to FR-021, FR-023 to FR-027 |
| 7 | `feature/014-…` into `main`, after the complete comparison of totals | SC-001 to SC-005 |
| Later | Remove the unused columns, in a release after this one (FR-027) | |

FR-028 to FR-031 apply to every pull request that they concern. Umbuchungen are listed on the old
page until pull request 6. Nobody sees this state, because only the complete feature reaches `main`.

**Release**: the owner makes a fresh copy of the online database with `pnpm backup:now` first. The
conversion cannot be undone by going back to the previous version.

## Known limits

- **Going back after the release**: the previous version works, but it shows "Altersvorsorge" as "Rücklage" and does not know owners, Umbuchungen and contributions. Converted entries are missing on its page "Überweisungen". No total changes.
- **The plan describes `main` from 2027-01-02.** The privacy fixes and the test repairs change files that are named here, above all `sw.ts`. Pull request 1 checks the plan against the code again.
- **A yearly cost that ends within its period**: smoothed contributions stop with the contract, as in "Geglättet" today.

## Complexity Tracking

No violation to justify.
