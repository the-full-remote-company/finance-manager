# Implementation Plan: Remove old sign-in attempts and browser copies

**Branch**: `claude/project-thread-qnwkwl`, from `origin/main` | **Date**: 2027-01-02 | **Spec**: [spec.md](./spec.md)

**Status**: Approved on 2027-01-02

**Input**: Feature specification from `specs/013-stored-data-cleanup/spec.md`

## Summary

One rule in the web app forbids storing any data answer. Sign-out, account deletion and an ended
session also tell the browser to empty its own storage, and the app deletes the offline copy. The
existing function for old counts is finally used, and account deletion removes the counts of that
account.

## Technical Context

**Language/Version**: TypeScript 6.0.3, Node.js 22

**Primary Dependencies**: None added, removed or updated.

**Storage**: PostgreSQL 17, unchanged. No migration: the app may already delete rows in `auth_attempts`.

**Testing**: Vitest for the API and the release check, Playwright for the browser.

**Target Platform**: Web app, on Vercel and self-hosted.

**Project Type**: pnpm/Turborepo monorepo.

**Constraints**: Offline reading stays as it is. The interface description must not change.

**Scale/Scope**: about 10 source files with a few lines each, no new screen or text.

## The change

**On the device**

1. `apps/web/next.config.ts`: every address under `/api/` answers with `Cache-Control: no-store` (research, R1).
2. `packages/api/src/context.ts` and `create-context.ts`: a resolver can ask for the browser copies to
   be removed, in the same way as it already clears the session cookie. `auth.signOut`,
   `dataRights.deleteAccount` and `auth.session`, if there is no session, ask for it.
3. `apps/web/app/api/trpc/[trpc]/route.ts`: adds `Clear-Site-Data: "cache"` to such an answer (research, R2).
4. `apps/web/lib/device-copies.ts`, new: deletes the offline copy. Sign-out and account deletion use it
   instead of their two identical blocks, and `use-require-session.ts` uses it when there is no session.
5. `apps/web/sw.ts`: an answer that was requested before a successful change or sign-out is not written
   to the offline copy afterwards (research, R4).

**In the database**

6. `packages/api/src/middleware/rate-limit.ts`: `consumeRateLimit` deletes counts older than one hour
   after counting. A failure is caught and logged without any detail (research, R3).
7. `packages/api/src/routers/dataRights.ts`: account deletion deletes the counts for the email address and
   the account in the same transaction. If that fails, nothing is deleted and the person sees an error.

**After a release**

8. `scripts/release/check-online.mjs`: fails if an answer under `/api/` lacks `no-store`.

## Tests

| Requirement | Test | Today |
|---|---|---|
| FR-001, FR-002 | End-to-end, against the self-hosted build: a successful answer, an error and an unknown address forbid storing | fails |
| FR-003, SC-001 | End-to-end: open every page, load the export, sign out. No data answer is left in the browser or the offline copy | fails |
| FR-003, older copies | End-to-end: a file that may be stored is in the browser's storage before sign-out and gone after it. It stands for copies from before the correction | fails |
| FR-003, account deletion | End-to-end: the same after deleting the account | fails |
| FR-004 | End-to-end: end the session, open a page, both copies are gone | fails |
| FR-005 | The existing `us3-offline.spec.ts`, unchanged | passes |
| Edge case, running update | End-to-end: sign out while an answer is held back, the offline copy stays empty | fails |
| FR-006, SC-002 | API: old and current counts, then a failed and a successful sign-in, a registration and a new link | fails |
| FR-007 | API: a used-up limit stays used up. Signing in works even if the app may not delete counts | protects the rule |
| FR-008, SC-003 | API: counts from two network addresses, for the email address and the account, are gone after deletion. Counts of others stay | fails |
| FR-009 | API: the log of the failed deletion contains no fingerprint or address | protects the rule |
| FR-012 | Script: the check fails if the answer may be stored | fails |

`scripts/tests/release.test.ts` imitates the online app, so its answers get the new setting. No other
existing test changes.

## Constitution Check

_Checked before Phase 0 and again after Phase 1. Result of the second check: no violation._

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | `auth_attempts` is the documented exception without a workspace. No policy changes. Only counts with the fingerprints of the deleted account are removed. |
| II. Money is integer minor units | Not affected | No amounts are calculated. |
| III. Test-first | Pass | It concerns session handling, so the failing tests are the first commit after the documents. |
| IV. Accessibility | Pass | No new element. The end-to-end tests include the accessibility scan. |
| V. Design system | Not affected | No style changes. |
| VI. Domain logic is transport-agnostic | Pass | The API only says that copies must go. The web app turns this into a header. |
| VII. Portability | Pass | Both headers are web standards and are set by the app, not by the hosting provider. |
| VIII. Personal data | Pass | The purpose of the change. |
| IX. Agents | Pass | No test is weakened. |

**Decision record (ADR)**: not required for a correction within existing boundaries. The change in the
service worker follows ADR 0006 and ADR 0010.

## Project Structure

```text
specs/013-stored-data-cleanup/
├── spec.md
├── plan.md                  # This file
├── research.md              # Decisions R1 to R5
├── quickstart.md            # How to prove that it works
├── checklists/requirements.md
├── verification.md          # Recorded results, written during implementation
└── tasks.md
```

No data model and no contracts folder: neither the tables nor the interface change.

## Order of work

One pull request with these commits: the documents, the failing tests, the corrections. The second
commit is red on purpose. Only the finished branch has to be green.

## Known limits

- **Chromium can take a few seconds to empty its storage** at sign-out, a known problem of the browser
  (research, R2). It is measured during implementation.
- **Browsers without this function** (Safari before 17, Firefox 94 to 137) keep copies from before the
  correction until they replace them. They store no new ones.
- **Safari and Firefox are not tested automatically.** The owner checks sign-out once on their own devices.

## Complexity Tracking

No violation to justify.
