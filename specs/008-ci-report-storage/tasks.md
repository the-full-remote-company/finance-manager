---
description: "Task list for 008-ci-report-storage"
---

# Tasks: Keep test reports within the free storage

**Input**: Design documents from `/specs/008-ci-report-storage/`

**Prerequisites**: [plan.md](./plan.md) (approved on 2026-12-22), [spec.md](./spec.md), [research.md](./research.md), [quickstart.md](./quickstart.md)

**Tests**: A trial on GitHub instead of an automated test (research, R4). No existing test changes (FR-006).

**Organization**: Grouped by user story, delivered in one pull request.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to

## Rules for all phases

- The two deleted files in `docs/` belong to the owner and stay out of every commit.
- Pushing, opening a pull request and deleting a branch on GitHub happen only with the owner's go-ahead. Only the owner merges.
- Results are recorded in `specs/008-ci-report-storage/verification.md`.

---

## Phase 1: Setup

- [X] T001 Create branch `008-ci-report-storage` from `origin/main` in a worktree of its own, and commit only `specs/008-ci-report-storage/`

No foundational phase: nothing has to exist before the user stories.

---

## Phase 2: User Story 3 - The new month starts empty (Priority: P1)

**Goal**: The old reports no longer count in January.

**Independent Test**: The list of stored reports contains only the exempt one.

- [X] T002 [US3] With the owner's approval: delete the old reports except the newest one of pull request 2 of feature 007 (FR-007, SC-004)
  _Result, 2026-12-22:_ 55 deleted, 1 left (5.9 MB). A run whose report was deleted still has its 12 jobs, its result and its logs.
- [X] T003 [US3] Record the result of T002 and the figures from before (56 reports, 3.79 GB, 90 days) in `specs/008-ci-report-storage/verification.md`

**Checkpoint**: Done independently of the change of the workflow.

---

## Phase 3: User Story 1 - Reports disappear on their own (Priority: P1) 🎯 MVP

**Goal**: New reports expire after 3 days.

**Independent Test**: The expiry date of a new report is 3 days after it was stored.

- [X] T004 [US1] Name the upload step in `.github/workflows/ci.yml` and set `retention-days: 3` as written in the plan. Condition, action version, report name and path stay unchanged (FR-001, FR-002)

---

## Phase 4: User Story 2 - A blocked upload hides nothing (Priority: P2)

**Goal**: A refused upload does not look like a second cause.

**Independent Test**: With failed tests and a rejected upload, the job is red and names only the tests.

- [X] T005 [US2] Set `continue-on-error: true` on the upload step in `.github/workflows/ci.yml`, with the comment from the plan. Add the sentence about this one exception to the comment at the top of the file, whose rule for jobs stays (FR-003, FR-004, FR-005)

---

## Phase 5: Trial and pull request

- [X] T006 Run the gates of `pnpm verify` against a separate test database, never `finance`, and compare end-to-end failures with `docs/known-e2e-failures.md`. Record the result in `specs/008-ci-report-storage/verification.md`
- [X] T007 Prepare branch `008-trial` locally with the temporary workflow `.github/workflows/trial-008.yml`: two jobs with the upload step copied from `ci.yml`, each after a step that fails on purpose, one with a report name that the action rejects (research, R4). It runs only on a push to `008-trial`
- [ ] T008 With the owner's go-ahead: push `008-trial`, compare the run with [quickstart.md](./quickstart.md) step 1 (SC-001, SC-003) and record it in `specs/008-ci-report-storage/verification.md`. Then delete the branch and the few bytes of trial report. If GitHub refuses the normal upload because the allowance is used up, record SC-001 as open until January
- [X] T009 Set the status in `specs/008-ci-report-storage/spec.md` to implemented, name what is still open, and mark the finished tasks
- [X] T010 With the owner's go-ahead: push `008-ci-report-storage` and open the pull request, with the articles it touches (IX, and why the exception is no weakened gate)

---

## Phase 6: After the merge

These checks need a later date. Their results go into `specs/008-ci-report-storage/verification.md` with the next change of the repository.

- [ ] T011 On the first run whose end-to-end job is green: confirm that the upload step is skipped (SC-002)
- [ ] T012 If T008 left it open: confirm the 3 days on the first report stored in January (SC-001)
- [ ] T013 In February 2027: ask the owner for the storage use of January and compare it with the allowance (SC-005)

---

## Dependencies & Execution Order

- T001 → T003 → T004 → T005 → T006 and T007 → T009 → T010 → merge by the owner → T011 to T013
- T008 was planned before T009. The owner opened the pull request first, so it is still open.
- T002 is independent and already done.

## Parallel Opportunities

T007 can be prepared while T006 runs, on a branch of its own. T004 and T005 change the same step and
follow one another.

## Implementation Strategy

**MVP**: T004. The period of 3 days alone keeps the storage below the allowance, going by the
reports of December. T005 only makes a refused upload easier to understand. Both are too small for
separate pull requests.
