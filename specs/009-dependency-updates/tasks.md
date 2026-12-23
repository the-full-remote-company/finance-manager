---
description: "Task list for 009-dependency-updates"
---

# Tasks: Merge the pending dependency updates

**Input**: Design documents from `/specs/009-dependency-updates/`

**Prerequisites**: [plan.md](./plan.md) (approved on 2026-12-23), [spec.md](./spec.md), [research.md](./research.md), [quickstart.md](./quickstart.md)

**Tests**: The existing checks (research, R4).

**Organization**: Grouped by user story, delivered in one pull request.

## Rules for all phases

- Pushing and opening the pull request happen only with the owner's go-ahead. Only the owner merges.
- The database `finance` is not used.
- Results are recorded in `specs/009-dependency-updates/verification.md`.

## Phase 1: User Story 1 - The updates are in, and the app works as before (Priority: P1) 🎯 MVP

- [X] T001 [US1] Take `apps/web/package.json`, `packages/api/package.json`, `packages/auth/package.json` and `pnpm-lock.yaml` from the commit of pull request 2, install with `--frozen-lockfile`, and see the code check and the OpenAPI check fail for the reasons in the specification (FR-001, FR-002)
- [X] T002 [US1] Replace the outdated call in `apps/web/lib/trpc/client.ts` as written in the plan (FR-003)

## Phase 2: User Story 2 - The interface description is correct (Priority: P2)

- [X] T003 [US2] Generate `packages/api/openapi/openapi.json` and confirm that only names and example messages of the errors 400, 401 and 403 differ (FR-004)

## Phase 3: Proof and pull request

- [X] T004 Run the local checks, the integration and isolation tests against a separate database, and the production build. Record the results
- [ ] T005 With the owner's go-ahead: push the branch and open the pull request, with the articles it touches
- [ ] T006 Follow the twelve checks on GitHub, end-to-end tests included, and solve what fails without weakening a check (FR-005)
- [ ] T007 Record the results, set the status in `spec.md` to implemented and mark the finished tasks

## Phase 4: After the merge

- [ ] T008 Confirm that Dependabot has closed pull request 2. If not, ask the owner to close it

## Order

T001 → T002 and T003 → T004 → T005 → T006 → T007 → merge by the owner → T008
