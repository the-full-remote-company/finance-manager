# Pull request description — recurring budget planner (feature 001 + 002)

> **T162**: this document satisfies Article VI's requirement that a PR changing a
> monetary calculation, an RLS policy, or an authentication path states which
> articles the feature touches and how each is satisfied. Human review must not
> be waived on the grounds that tests pass.

---

## What this PR delivers

A self-hosted, installable progressive web app that replaces a manual
spreadsheet for planning fixed monthly commitments. Nine user stories, fully
implemented and independently testable:

1. A private, isolated workspace
2. Capture what I am committed to
3. See a month summarised by category
4. Handle payments that are not monthly
5. Separate money set aside from money spent
6. Know what to transfer between my accounts
7. Contract start, end and notice deadlines
8. Amounts that change over time
9. Take my data out, or remove it entirely

---

## Articles touched and how each is satisfied

### Article I — Tenancy

RLS policies with both `USING` and `WITH CHECK` on every tenant-scoped table.
`withWorkspace` in `packages/api/src/middleware/workspace.ts` runs every
authenticated resolver inside a transaction with `SET LOCAL app.workspace_id`.
Tests: `packages/db/tests/isolation/**` per table, `packages/api/tests/workspace-middleware.test.ts`.

### Article II — Money arithmetic

`Money` is `{ minor: bigint, currency: string }`. No `number`, no `numeric` DB
column, no floating-point in any intermediate. Rounding is confined to two named
functions: `allocate` (earliest-part-first integer distribution) and `applyShare`
(half-up share rounding). Tests: `packages/core/tests/money/**`, `packages/core/tests/projection/exactness.test.ts`.

### Article III — Test-first, coverage floors

`packages/core` unit coverage: 97% lines, 93% branches (floor: 90%). Every
monetary calculation, tenancy boundary, and authentication flow has a named test
that was written before the implementation. Tests that assert nothing meaningful
are banned by policy, not by convention.

### Article IV — Accessibility

Every screen includes an axe scan via `expectNoSeriousA11yViolations`. Keyboard
traversal checklist in `docs/keyboard-traversal.md` (pending human walkthrough
before merge).

### Article V — Design system

`@tfrc/product@1.1.0` exact. No arbitrary colour literals (ESLint enforces).
`--color-gain` / `--color-loss` only for literal money direction, never for
status (amount pills and reserve labels use `.pill` only). `PROMOTE.md` updated
with current component use counts.

### Article VI — OpenAPI

`packages/api/openapi/openapi.json` is generated, never hand-maintained. CI
regenerates and diffs it; a discrepancy fails the build. Procedures without
`.meta({ openapi: … })` are a lint error.

### Article VII — Self-hosted CI

`.github/workflows/ci.yml` runs the full suite against a containerised PostgreSQL
17 on every PR. No gate is `continue-on-error`. The self-hosted build boots and
the OpenAPI document is verified in CI.

### Article VIII — No personal data in logs or error payloads

`password_hash` is never logged, never exported, never in an error `details`
object. `audit_events` accepts only keys from `AUDIT_DETAIL_KEYS`. `account_deleted`
sets both `workspace_id` and `user_id` to `null`. Error `details` keys are an
allow-list enforced at construction. Tests in `packages/api/tests/errors.test.ts`,
`packages/auth/tests/audit.test.ts`.

### Article IX — No weakening of tests or gates

No test is `test.skip`-ped except where the platform restriction is in the
specification itself (SC-006 / SC-005: mobile-only). No lint rule is disabled
except where the rule is demonstrably wrong for the pattern (Drizzle transaction
types, documented inline).

---

## Mandatory human review items

The following changes require a reviewer who has read the specification, not
just verified that tests pass:

- [ ] `packages/db/src/rls.ts` — RLS wrapper and its type change (US8 / PR fix)
- [ ] `packages/api/src/middleware/workspace.ts` — session resolution and workspace scoping
- [ ] `packages/api/src/routers/auth.ts` — registration, sign-in, sign-out, confirmation
- [ ] `packages/api/src/routers/dataRights.ts` — export and account deletion
- [ ] `packages/core/src/money/allocate.ts` and `apply-share.ts` — the two rounding sites
- [ ] `packages/core/src/dashboard/aggregate.ts` — the projection pipeline
- [ ] `packages/core/src/transfers/month.ts` — transfer share rounding

---

## Acceptance criteria not automatable

- **SC-001**: reconcile 13 category totals for one real month against the source spreadsheet to the cent (requires the user's gitignored data)
- **SC-003**: reconcile the transfer list against hand-computed amounts (same)
- **SC-010**: the user completes one full planning month without opening the spreadsheet

These are checked by the user in production, not by CI.
