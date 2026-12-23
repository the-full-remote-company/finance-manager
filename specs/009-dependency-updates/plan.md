# Implementation Plan: Merge the pending dependency updates

**Branch**: `claude/project-thread-paibxp`, from `origin/main` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-dependency-updates/spec.md`

## Summary

The package files and the lockfile are taken unchanged from pull request 2. On top of them, one call
in the web app changes and the OpenAPI document is generated again.

## Technical Context

**Language/Version**: TypeScript 6.0.3, Node.js 22

**Primary Dependencies**: The nine updates of FR-001. None is added or removed.

**Storage**: PostgreSQL 17, unchanged. No migration.

**Testing**: The existing checks. Three of them are red without the corrections and prove them. No new test is needed (research, R4).

**Target Platform**: Web app, self-hosted.

**Project Type**: pnpm/Turborepo monorepo.

**Constraints**: Reading stays GET and writing stays POST (ADR 0006). No check may be weakened.

**Scale/Scope**: 3 package files, the lockfile, 1 source file, 1 generated file.

## The change

In `apps/web/lib/trpc/client.ts`:

```ts
import { createTRPCClient, httpLink, routerType, type TRPCClient } from "@trpc/client";

return createTRPCClient({
  router: routerType<AppRouter>(),
  links: [ /* unchanged */ ],
});
```

`routerType` returns an empty object. It only carries the type and sends nothing.

In `packages/api/openapi/openapi.json`, written by `pnpm --filter @finance/api openapi:generate`: the
names and example messages of the general errors 400, 401 and 403.

## Constitution Check

_Checked before Phase 0 and again after Phase 1. Result of the second check: no violation._

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Pass | No table or query changes. The isolation tests run against the updated packages. |
| II. Money is integer minor units | Not affected | No amount is touched. |
| III. Test-first | Pass | The checks that fail on pull request 2 are the failing tests. They were seen to fail for the stated reasons before the correction. |
| IV. Accessibility | Pass | No visible change. The accessibility scan runs with the new versions. |
| V. Design system | Not affected | `@tfrc/product` stays at its version. |
| VI. Domain logic is transport-agnostic | Pass | The OpenAPI document is generated, not edited. |
| VII. Portability | Pass | No new service. The self-hosted build is one of the checks. |
| VIII. Personal data | Pass | No new data and no new processor. |
| IX. Agents | Pass | The outdated call is replaced. The rule that reports it stays. |

**Decision record (ADR)**: not required. No package is added or removed, and no earlier decision changes.

## Project Structure

```text
specs/009-dependency-updates/
├── spec.md
├── plan.md                  # This file
├── research.md              # Decisions R1–R4
├── quickstart.md            # How to prove that it works
├── checklists/requirements.md
├── verification.md          # Recorded results, written during implementation
└── tasks.md

apps/web/package.json, packages/api/package.json, packages/auth/package.json, pnpm-lock.yaml
apps/web/lib/trpc/client.ts
packages/api/openapi/openapi.json
```

No data model and no contracts folder: no data changes, and the only interface description is the
generated document.

## Order of work

One pull request with three commits: the documents, the updates as Dependabot proposes them, and the
two corrections. So the corrections can be reviewed on their own.

## Known limits

- **The second commit alone is red.** Neither part passes without the other (FR-006). Only the finished branch has to be green.
- **The vulnerability scan stays blind** to the Next.js problems named in the specification.

## Complexity Tracking

No violation to justify.
