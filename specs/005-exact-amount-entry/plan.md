# Implementation Plan: Store Typed Amounts Exactly as Meant

**Branch**: `005-exact-amount-entry` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-exact-amount-entry/spec.md`

## Summary

Three forms turn typed text into cents with the same faulty expression
(`Math.round(Number.parseFloat(text.replace(",", ".")) * 100)`). It stops reading at the
second separator, accepts trailing rubbish, rounds silently and computes money in floating
point. Stored amounts cannot be edited, although the server already offers the procedure.

Technical approach: one reader for amount text in `packages/core`, built test-first, that
works on digits and `bigint` only and returns either cents or a reason for refusal. A second
function in the same place decides what the field shows after each input (point becomes
comma, only one comma, pasted text is tidied). A presentational `AmountField` in
`packages/ui` and a small hook in `apps/web` replace the three inputs. The edit function
reuses the existing `Modal` and the existing `amounts.update` procedure. The server enforces
the upper limit too. No database change, no new package, no new CSS.

## Technical Context

**Language/Version**: TypeScript 6.0 on Node.js 22 LTS

**Primary Dependencies**: Next.js 16, React 19, tRPC 11, zod 4, next-intl 4. All present; none is added.

**Storage**: PostgreSQL 17, unchanged. Amounts are already `bigint` cents with a currency and a check that they are not negative.

**Testing**: Vitest (`core`, `ui`, `integration` projects) and Playwright against a real database, at a phone and a desktop size.

**Target Platform**: Self-hosted web app (PWA), current browsers, phone keyboards included.

**Project Type**: pnpm/Turborepo monorepo.

**Performance Goals**: None beyond today's. Reading an amount is a few string checks per key press.

**Constraints**: No floating point on the way from text to cents (Article II). Works with keyboards that only offer a point. The cursor must not jump when the app replaces a character.

**Scale/Scope**: 3 existing inputs plus 1 new one, on 2 screens; 3 procedures get an upper limit.

## Constitution Check

*Checked before Phase 0 and again after Phase 1. Result of the second check: no violation.*

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | No new table or policy. `amounts.update` gets its missing test, including the attempt to edit another workspace's amount. The isolation suite stays untouched. |
| II. Money is integer minor units | Pass, and repairs an existing violation | The three forms compute money in floating point today. The new reader uses digits and `bigint`. Field text is produced with `Intl.NumberFormat`, not by hand. |
| III. Test-first | Pass, binding for the order of work | It is a reported defect and code in `packages/core`. The first commit contains only failing tests, and their failure is recorded in the pull request. |
| IV. Accessibility | Pass, with one open dependency | Label, message and field are connected, and focus moves to a refused field. The new dialog gets its own scan. The full-page scans of both screens already exist and stay as they are; they fail today because of text contrast, which feature 004 fixes. See "Known limits". |
| V. Design system | Pass | Only classes that are already consumed (`.field`, `.num`, `.btn*`). No new CSS. `num` is used today without being covered by the class contract test; it is added to both lists of that test, which makes the check stricter. `PROMOTE.md` is updated in the same commit. |
| VI. Domain logic is transport-agnostic | Pass, and repairs an existing violation | The reading rule moves from the React pages to `packages/core`. `packages/ui` stays presentational and receives no function from `core`, because its boundary allows `core` types only. |
| VII. Portability | Not affected | No service, no provider. |
| VIII. Personal data | Pass | No new data. Amount texts and amounts are not logged. |
| IX. Agents | Pass | No test, rule or gate is weakened. One existing test forced a different design for the upper limit (research, R5). |

**Decision record (ADR)**: not required. No package, service, database pattern or transport
changes.

**Human review**: required for both pull requests, because they change how a monetary value
is calculated. It cannot be waived.

## Project Structure

### Documentation (this feature)

```text
specs/005-exact-amount-entry/
├── spec.md
├── plan.md              # This file
├── research.md          # Decisions R1–R9
├── data-model.md        # Existing entities and validation rules
├── quickstart.md        # How to prove that it works
├── contracts/
│   ├── amount-text.md   # Reading rules and field behaviour
│   └── procedures.md    # Server procedures that are affected
├── checklists/
│   └── requirements.md
├── verification.md      # Recorded results, written during implementation
└── tasks.md             # Created by /speckit-tasks, not by this plan
```

### Source Code (repository root)

```text
packages/core/
├── src/money/amount-text.ts             # NEW  reader, field text, upper limit
├── src/money/index.ts                   #      exports
└── tests/money/amount-text.test.ts      # NEW  written first

packages/ui/
├── src/AmountField.tsx                  # NEW  label, input, message, cursor position
├── src/index.ts                         #      export
├── tests/amount-field.test.tsx          # NEW
└── tests/design-system-contract.test.ts #      `num` added (18 classes)

packages/api/
├── src/schemas/primitives.ts            #      chargeAmountSchema next to moneySchema
├── src/routers/{amounts,overrides,commitments}.ts   # use it for input
└── tests/{primitives,amounts}.test.ts   #      upper limit; amounts.update

apps/web/
├── lib/use-amount-field.ts              # NEW  connects core, field and German messages
├── app/(app)/commitments/new/page.tsx   #      uses the field
├── app/(app)/commitments/[id]/page.tsx  #      uses the field twice, opens the dialog
├── app/(app)/commitments/[id]/edit-amount-dialog.tsx   # NEW
├── messages/de.json                     #      messages and labels
└── tests/
    ├── support/a11y.ts                  #      additional scan for one region
    ├── e2e/feature-005-amount-entry.spec.ts   # NEW  written first
    └── e2e/feature-005-edit-amount.spec.ts    # NEW

scripts/verify-design-system.mjs         #      `num` added
PROMOTE.md                               #      AmountField added, Modal and class counts
```

**Structure Decision**: The existing package layout fits. The rule lives in `core`, the look
in `ui`, the wiring and the German texts in `web`.

## Order of work

Two pull requests, each of which is useful alone:

1. **Exact entry** (User Story 1): failing tests, reader, field, three forms, upper limit on the server.
2. **Editing** (User Story 2): missing tests for `amounts.update`, dialog, end-to-end test.

The second one needs `AmountField` from the first.

## Corrections after the first run of Story 2

Approved by the owner on 2026-12-17. The findings are in [verification.md](./verification.md).

- **Order of the entries** (T032): `commitments.get` sorts the amounts by the date from which they apply and the single-month amounts by month, oldest first. Without it, the database may return a changed row last. No calculation depends on the order.
- **Close button** (T033): the shared `Modal` makes it at least `--touch-min` wide. This also changes the dialogs for accounts and categories.
- **Amount history on a phone** (T034): its rows may wrap, so that both buttons can be seen. Nothing else of the phone layout changes.

## Known limits

- **`main` is red.** Success is therefore measured as: every new test passes, and no test that passed before fails. The list of failing tests is recorded before the first change.
- **Full-page accessibility scans** of the two screens cannot become green before feature 004. SC-005 is proven by the scan of the new dialog and by comparing the reported violations before and after.
- **A pass with a real screen reader** is required for the new dialog and has to be done by a person. The result is recorded in the pull request.
- **Uncommitted repairs** on `claude/cranky-colden-07ba29` touch the same detail page tests (`us8-amount-history.spec.ts`). This feature uses its own test files, so that the two do not collide.

## Complexity Tracking

No violation to justify.
