# Feature Specification: Keep test reports within the free storage

**Feature Branch**: `008-ci-report-storage`

**Created**: 2026-12-22

**Status**: Implemented on 2026-12-22 (approved on 2026-12-22). Still open: the proof on GitHub (SC-001, SC-003) and the checks after the merge (SC-002, SC-005), see [verification.md](./verification.md).

**Input**: Briefing of the owner, 2026-12-22: reduce the storage that the automated checks use on
GitHub. Successful runs upload no test report, reports of failed runs expire after 3 days and are
much smaller, a blocked upload does not fail the pipeline, and the old reports are deleted.

## Background

The organisation has 0.5 GB of free storage for reports. According to the owner, the allowance for
December was used up on 2026-12-22. GitHub adds up the storage hour by hour, so every stored report
keeps counting until it expires or is deleted.

Measured on 2026-12-22:

| Question | Finding |
|---|---|
| What is stored? | 56 reports of the end-to-end tests, 3.79 GB together. Nothing else is uploaded by any workflow. |
| When is a report uploaded? | Only when the end-to-end job fails. This is already the case today. |
| How long is it kept? | 90 days, because no period is set. |
| What is recorded? | A trace for each failed test only. No videos and no separate screenshots. This is already the case today. |
| What makes a report large? | The number of failed tests: about 1.5 to 3 MB each. Reports shrank from about 95 MB on 2026-12-01 to 6 MB on 2026-12-21, as the known failures were repaired. |

So the assumption in the briefing, that successful tests are recorded too, is **not** confirmed. The
cause is that many runs failed, with many failures each, and every report is kept for 90 days.

A rough calculation with the reports of December, for the whole month: with 90 days they need about
four times the allowance, with 3 days about three quarters of it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reports disappear on their own (Priority: P1)

The owner no longer has to watch the storage. A report is there while somebody works on the failure,
and then it is gone.

**Why this priority**: The long storage period is the main cause. Without this change the allowance
is used up again every month.

**Independent Test**: Let the end-to-end job fail once and read the expiry date of its report.

**Acceptance Scenarios**:

1. **Given** a run whose end-to-end tests fail, **When** its report is stored, **Then** the report expires 3 days later.
2. **Given** a run whose end-to-end tests pass, **When** it ends, **Then** it has stored no report.

---

### User Story 2 - A blocked upload hides nothing (Priority: P2)

While the allowance is used up, an upload can be refused. Whoever opens the run still sees that the
tests are the reason for the red check, not the upload.

**Why this priority**: A report is only uploaded after a failure, so a refused upload never turns a
green run red. It only adds a second, misleading error.

**Independent Test**: On a trial branch, let a test and the upload fail on purpose, and read what the
job names as the cause.

**Acceptance Scenarios**:

1. **Given** failed tests and a refused upload, **When** the job ends, **Then** it is red because of the tests, and the upload is not counted as a cause.
2. **Given** failed tests and a successful upload, **When** the job ends, **Then** it is red as today.

---

### User Story 3 - The new month starts empty (Priority: P1)

The reports stored so far no longer use up the allowance of January.

**Why this priority**: The new period only applies to new reports. The old ones would stay until
March 2027 and use up the allowance of January within about 4 days.

**Independent Test**: List the stored reports before and after the deletion.

**Acceptance Scenarios**:

1. **Given** the owner's explicit approval, **When** the old reports are deleted, **Then** only the exempt report is still listed, and the runs with their logs and results are still there.

### Edge Cases

- The job fails before the tests start: there is no report, and the job is red because of the earlier step.
- The allowance is used up: the report is missing, but the log still names every failed test.
- A failure is examined after more than 3 days: the run has to be repeated to get a new report.
- One change breaks many tests at once: the report is large again, but only for 3 days.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A test report MUST be stored only when the end-to-end job failed, as today.
- **FR-002**: A stored test report MUST expire after 3 days.
- **FR-003**: A failed upload MUST NOT count as a failure of the job.
- **FR-004**: Failed tests MUST turn the job red, whether or not the upload succeeds. FR-003 MUST apply to the upload only, and to no check.
- **FR-005**: The rule at the top of the workflow, that no job may ignore its failures, MUST stay. The one exception for the upload MUST be explained where it is made.
- **FR-006**: What is recorded for a failed test MUST stay as it is. No test may be removed, skipped or weakened.
- **FR-007**: The test reports stored before this change MUST be deleted, but only after the owner's explicit approval. The newest one, which belongs to the open pull request 2 of feature 007, is exempt (owner, 2026-12-22). Runs, logs and results MUST be kept.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of new reports expire 3 days after they were stored (today 90 days).
- **SC-002**: 0 successful runs store a report.
- **SC-003**: With failed tests and a refused upload, the job is red and names only the tests as the cause.
- **SC-004**: After the deletion, 1 of the 56 reports measured on 2026-12-22 is still stored, the exempt one with 6 MB (before: 3.79 GB).
- **SC-005**: The storage used in January 2027 stays below the free allowance.

## Assumptions

**Decisions confirmed by the owner's approval on 2026-12-22**

- **The recording settings stay as they are.** The briefing proposes three. The one for traces is already in place, and videos are already off. Screenshots on failure would make reports larger, not smaller, because none are taken today. For the same reason the question whether screenshots of successful tests are needed as evidence does not arise: there are none.
- **"Much smaller" counts as reached**, by the repaired tests: from about 95 MB to 6 MB. In 11 local traces, about 38% of the size was the recorded sequence of pictures and about 37% typefaces. Leaving out the pictures would save about a third, but makes failures harder to understand. With a period of 3 days this is not needed.
- **The deletion does not depend on the change of the workflow.** It changes no file and can be done as soon as the owner approves it.

**Out of scope**

- Making the repository public, a paid plan, or a higher budget (excluded by the owner).
- The end-to-end tests that still fail. They belong to feature 007.
- The typefaces that the app loads in advance. This is a known finding that needs its own specification.

**Dependencies**

- GitHub calculates the storage with a delay, and the allowance starts anew on 2027-01-01. SC-005 can only be checked after January.
- Open pull requests get the new period once they contain the change.
