# Feature Specification: Merge the pending dependency updates

**Feature Branch**: `claude/project-thread-paibxp`

**Created**: 2026-12-23

**Status**: Implemented on 2026-12-23 (approved on 2026-12-23). Still open: the closing of pull request 2 after the merge, see [verification.md](./verification.md).

**Input**: Request of the owner, 2026-12-23: a specification for the open dependency update, pull
request 2. It brings nine updates, and three of its twelve checks are red.

## Background

Dependabot proposes nine updates of packages that the running app uses. Measured on 2026-12-23 on
pull request 2, after it was rebased onto the current `main`:

| Red check | Cause |
|---|---|
| Code check | The tRPC client 11.36 marks the way the app creates its client as outdated. The old way still works, but is removed in version 12. One place is affected, `apps/web/lib/trpc/client.ts`. |
| OpenAPI document | The generator (`trpc-to-openapi` 3.8) names the general errors 400, 401 and 403 differently, for example "Unauthorized" instead of "Authorization not provided". The committed document still has the old names. |
| Integration and isolation | The same cause: one of 264 tests compares the committed document with a newly generated one. The other 263 pass. |

So there are two causes, and no check reports a defect in the behaviour of the app. In a trial, one
changed call and a newly generated document solved both. The type check, the code check and the
unit tests of the web app then passed. The database and end-to-end tests were not run with the trial.

**Why it should not wait.** `main` uses Next.js 16.4.6. Version 16.5.2, which is part of the
update, fixes eight security problems, five of them rated high. By published reports all versions
from 16.0.0 to 16.5.1 are affected. The app appears hardly exposed: it uses no server actions, no
image component, no custom build folder and no access rules in the proxy. The update also contains
two security fixes for sending e-mail (`nodemailer` 10.6.7). The app checks addresses strictly
before it sends.

The vulnerability scan is green on `main` and reports none of this.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The updates are in, and the app works as before (Priority: P1)

The owner merges one pull request with all nine updates and green checks. Users notice nothing.

**Why this priority**: The updates contain security fixes, and every further week adds more changes
to the same pull request.

**Independent Test**: Run all checks on the finished branch, and compare the installed versions with
pull request 2.

**Acceptance Scenarios**:

1. **Given** the finished branch, **When** its checks run on GitHub, **Then** all twelve pass.
2. **Given** the finished branch, **When** the versions are compared with pull request 2, **Then** all nine are the same.
3. **Given** the updated app, **When** a user signs in, plans, or reads a visited month offline, **Then** everything works as before.
4. **Given** the update is merged, **When** Dependabot checks again, **Then** pull request 2 is closed without having been merged.

---

### User Story 2 - The interface description is correct (Priority: P2)

Whoever builds another client, such as the planned iOS app, reads a description that matches what
the installed generator produces.

**Why this priority**: The constitution requires a generated document (Article VI). Only general
names and examples of three errors change, so nobody is blocked today.

**Independent Test**: Generate the document again and compare it with the committed one.

**Acceptance Scenarios**:

1. **Given** the finished branch, **When** the document is generated again, **Then** it does not change.
2. **Given** the old and the new document, **When** they are compared, **Then** only names and example messages of the general errors 400, 401 and 403 differ.

### Edge Cases

- Dependabot changes pull request 2 before this is merged: the versions listed here count. Newer ones arrive in the next weekly update.
- Another pull request changes the lockfile first: this branch is brought up to date and all checks run again.
- An end-to-end test fails: it is compared with `docs/known-e2e-failures.md`. A new cause is a defect and is solved before merging.
- An address with a second "@" or with spaces around a dot: the e-mail package now refuses it. Registration already refuses such addresses.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST use these versions, the same as in pull request 2: `@tanstack/react-query` 5.108.7; `@trpc/client`, `@trpc/server` and `@trpc/tanstack-react-query` 11.36.15; `next` 16.5.2; `next-intl` 4.17.3; `serwist` 9.6.0; `trpc-to-openapi` 3.8.0; `nodemailer` 10.6.7.
- **FR-002**: No other directly used package may change its version.
- **FR-003**: The app MUST create its tRPC client in the way that is not marked as outdated. Reading MUST still use GET and writing POST, because the offline mode depends on it (ADR 0006).
- **FR-004**: The OpenAPI document MUST be generated, not edited by hand.
- **FR-005**: No rule, test or check may be switched off, skipped or weakened, and no finding may be ignored.
- **FR-006**: The updates and both corrections MUST arrive in one pull request, because neither passes the checks without the other.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 12 of 12 checks pass (pull request 2: three are red).
- **SC-002**: 9 of 9 updates are installed in the listed version.
- **SC-003**: No test that passes on `main` fails afterwards, and the number of tests does not fall.
- **SC-004**: Outside the package files, the lockfile, the generated document and the documents of this feature, one file changes.

## Assumptions

**Decisions confirmed by the owner's approval on 2026-12-23**

- **A new pull request replaces pull request 2.** It holds the nine updates, the corrections and this specification. Dependabot normally closes its own pull request once the versions are on `main`. Adding the corrections to Dependabot's branch was the alternative, and the owner decided against it.
- **Next.js 16.5.2, not 16.5.3.** Version 16.5.3 is from 2026-12-17 and does not yet meet the waiting period of seven days (ADR 0012). Its listed changes do not concern this app.
- **No visible change**, so there are no drafts of screens.

**Out of scope**

- Why the vulnerability scan does not report the Next.js problems. This is a finding for a specification of its own.
- Version 11 of `nodemailer` and any other major version.
- Changes to how Dependabot groups its updates.

**Dependencies**

- The information on affected Next.js versions comes from the release notes in pull request 2 and from published reports, not from the original security notices, which could not be opened.
