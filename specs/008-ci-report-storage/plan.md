# Implementation Plan: Keep test reports within the free storage

**Branch**: `008-ci-report-storage`, from `origin/main` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-ci-report-storage/spec.md`

## Summary

The step that uploads the test report gets a period of 3 days and may fail without counting as a
failure. The comment at the top of the workflow names this one exception. Nothing else changes.

## Technical Context

**Language/Version**: GitHub Actions workflow (YAML)

**Primary Dependencies**: `actions/upload-artifact@v7`, already in use. None is added or updated.

**Storage**: GitHub Actions artifacts, 0.5 GB free for the organisation.

**Testing**: A trial on GitHub, because the behaviour cannot be observed locally (research, R4). The existing gates run unchanged.

**Target Platform**: GitHub-hosted runners.

**Project Type**: pnpm/Turborepo monorepo.

**Constraints**: No check may be weakened. The Playwright settings stay as they are.

**Scale/Scope**: 1 file, 1 step, 1 comment.

## The change

In `.github/workflows/ci.yml`, job `e2e`:

```yaml
# Not a gate: the job is already red when this step runs. A refused upload,
# for example when the free storage is used up, must not look like a second
# cause. 3 days, because every stored report counts against 0.5 GB.
- name: Upload Playwright report
  if: failure()
  continue-on-error: true
  uses: actions/upload-artifact@v7
  with:
    name: playwright-report
    path: playwright-report/
    retention-days: 3
```

The comment at the top keeps its rule for jobs and gets one more sentence: the only step with
`continue-on-error` is the upload of the test report, which checks nothing.

## Constitution Check

_Checked before Phase 0 and again after Phase 1. Result of the second check: no violation._

| Article | Verdict | Reason |
|---|---|---|
| I. Tenant isolation | Not affected | No table, query or isolation test changes. |
| II. Money is integer minor units | Not affected | No amount is touched. |
| III. Test-first | Pass | A setting of the workflow, not a defect of the product. No test changes. The old behaviour is recorded: 90 days, measured on 56 reports. The trial proves the new one. |
| IV. Accessibility | Pass | The accessibility scan runs as before and still fails the job. |
| V. Design system | Not affected | No style changes. |
| VI. Domain logic is transport-agnostic | Not affected | No application code changes. |
| VII. Portability | Pass | No new service. Only the period of an existing upload changes. |
| VIII. Personal data | Pass | Reports contain test data only, and are kept for a shorter time. |
| IX. Agents | Pass | `continue-on-error` applies to the upload, not to a gate. The step `pnpm test:e2e` still decides the result (research, R2). |

**Decision record (ADR)**: not required. No package, service or rule of the constitution changes.

## Project Structure

```text
specs/008-ci-report-storage/
├── spec.md
├── plan.md                  # This file
├── research.md              # Decisions R1–R4
├── quickstart.md            # How to prove that it works
├── checklists/requirements.md
├── verification.md          # Recorded results, written during implementation
└── tasks.md                 # Created by /speckit-tasks, not by this plan

.github/workflows/ci.yml     # The only file outside specs/ that changes
```

No data model and no contracts: the feature has no data and offers no interface.

## Order of work

One pull request:

1. Change the step and the comment.
2. Run the trial on a separate branch, record the result, delete the branch. The trial needs the owner's go-ahead for the push and for the deletion of the branch.
3. Run the local gates and open the pull request, also with the owner's go-ahead.

This pull request and pull request 2 of feature 007 change different files, so they can be merged in any order.

## Known limits

- **Open branches** upload with 90 days until they contain the change. This includes pull request 2 of feature 007 and the open Dependabot requests.
- **The exempt report** stays until 2027-03-21 unless it is deleted earlier. It uses about 1% of the allowance.
- **Uploads may be refused until 2027-01-01.** Then the trial cannot show the 3 days, and this part is repeated in January.

## Complexity Tracking

No violation to justify.
