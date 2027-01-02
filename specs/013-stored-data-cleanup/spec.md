# Feature Specification: Remove old sign-in attempts and browser copies

**Feature Branch**: `claude/project-thread-qnwkwl`

**Created**: 2027-01-02

**Status**: Implemented on 2027-01-02 (approved on 2027-01-02). Details: [verification.md](./verification.md).

**Input**: Owner, 2027-01-02, on the proposal "delete old sign-in attempts, which are currently kept
forever, and tell browsers not to store your financial data": "Sounds like a good plan. Let's go"

## Clarifications

### Session 2027-01-02

- Q: When are old counts deleted? → A: At each use of the limit, without a timer. The last counts can stay until the next attempt.
- Q: What happens when a session ends by itself? → A: The same as at sign-out (FR-004), confirmed with the approval.

## Background

The app keeps data in two places longer than it needs to. Both are corrected before the owner enters
much real data.

**Sign-in attempts in the database.** To slow down password guessing, the app counts attempts for 15
minutes. Each count is stored with a fingerprint (hash) of the email address or account, and one of
the network address. The address itself is not stored, but someone who suspects an address can
calculate its fingerprint and compare. After the 15 minutes, a count has no purpose. The function
that deletes old counts exists and has a test, but nothing in the app uses it. So every count stays
forever, even after the account is deleted. This contradicts Article VIII and the data model of
feature 001 ("Rows older than the window are pruned").

**Answers stored by the browser.** The app may keep months that were already viewed on the device, so
that they can be read offline. It deletes this offline copy at sign-out. The browser also keeps a
second copy of its own, because the answers of the online app allow it. Sign-out does not delete that
one. It can hold every amount, account name and commitment that was viewed, and the whole data export.
This contradicts feature 001 (FR-035e): no financial data may be readable on the device after sign-out.

Measured on 2027-01-02:

| Checked | Result |
|---|---|
| Pages of the online app | may not be stored by the browser: correct |
| Data answers of the online app | `public, max-age=0, must-revalidate`: may be stored |
| Chromium, a small test page with that setting, offline copy deleted as at sign-out | the answer is still stored and readable |
| The same with "do not store" (`no-store`) | nothing is left |
| The same with "do not store", without a connection | the offline copy still works |

The last line answers whether the correction breaks offline reading: it does not. The offline copy is
controlled by the app and does not follow the browser's rule.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Nothing stays on the device after sign-out (Priority: P1)

The owner looks at their budget, downloads the export and signs out. Afterwards, neither the app nor
the browser holds any of these amounts on the device. Until then, months that were already viewed can
be read offline as before.

**Why this priority**: These are the real amounts, in plain text, on every device that is used.

**Independent Test**: Sign in, open all pages, load the export, sign out, and look for stored answers
in both the offline copy and the browser's own storage.

**Acceptance Scenarios**:

1. **Given** a signed-in person who opened every page and loaded the export, **When** they sign out, **Then** no answer with their data is left in the browser's storage or in the offline copy.
2. **Given** the same person, **When** they delete their account instead, **Then** the same applies.
3. **Given** a month that was viewed online, **When** the device is offline, **Then** the month is still shown and marked as possibly out of date, as today.
4. **Given** a device with browser copies from before this correction, **When** the person signs out for the first time afterwards, **Then** these copies are removed too.
5. **Given** a session that has ended by itself, for example after 30 days, **When** the app is opened online and shows the sign-in page, **Then** the offline copy and the browser copies are removed as at sign-out.

---

### User Story 2 - Old sign-in attempts disappear (Priority: P2)

Attempts are counted as long as the limit needs them and are deleted afterwards. If someone deletes
their account, its counts are deleted at once.

**Why this priority**: The data is only a fingerprint, but it is kept without a purpose and without an
end.

**Independent Test**: Create old and current counts, sign in, and check that only the current ones are
left. Delete the account and check that none of its counts is left.

**Acceptance Scenarios**:

1. **Given** counts that are older than one hour, **When** anyone tries to sign in, successfully or not, **Then** they are deleted.
2. **Given** someone who has used up their attempts, **When** old counts are deleted, **Then** they stay locked for the rest of the 15 minutes.
3. **Given** an account with counts, **When** it is deleted, **Then** no count for its email address or its account is left, not even a current one.
4. **Given** the counts that were collected until now, **When** the first person signs in after the release, **Then** they are gone without any manual step.

### Edge Cases

- Deleting old counts fails: signing in still works, and the next attempt deletes them.
- Two people sign in at the same time: both succeed, and the limit counts correctly.
- Sign-out without a connection: it fails as today. The person stays signed in and the copies stay.
- The session ended, but the device is offline: the app cannot know this. The offline copy stays readable until the app is online again.
- An update of the offline copy is still running during sign-out: it must not write the data back afterwards.
- A saved export file: it belongs to the person and is not touched.
- Encrypted daily copies of the database: they can hold counts until they are deleted after 30 days (feature 012, FR-011).

## Requirements *(mandatory)*

### Functional Requirements

**On the device**

- **FR-001**: Every data answer of the app MUST forbid the browser and everything between server and browser to store it. This includes the export, error answers and every future data answer, without a setting for each one.
- **FR-002**: This MUST apply wherever the app runs, not only at the current hosting provider (Article VII).
- **FR-003**: Sign-out and account deletion MUST remove the offline copy and the browser's own copies, including those from before this correction.
- **FR-004**: The same MUST happen when the app learns online that the session has ended.
- **FR-005**: Offline reading MUST keep working as specified in feature 001 (FR-035a to FR-035d).

**In the database**

- **FR-006**: Every use of the attempt limit (sign-in, registration, new confirmation link, account deletion) MUST delete counts that are older than one hour.
- **FR-007**: Deleting old counts MUST NOT shorten a lock that is still running, and a failure MUST NOT prevent signing in.
- **FR-008**: Account deletion MUST delete all counts for the email address and the account, from every network address.
- **FR-009**: No fingerprint, email address or network address MUST be written to a log in doing so.

**Checks**

- **FR-010**: For both errors, a test that fails with today's behaviour MUST exist before the correction (Article III).
- **FR-011**: An end-to-end test MUST check User Story 1 in a real browser, including the browser's own storage and offline reading.
- **FR-012**: The check of the online app after a release MUST fail if a data answer may be stored, because the hosting provider can add its own setting.

### Key Entities

- **Count of attempts**: how often a fingerprint of an email address or account, together with one of a network address, was used within 15 minutes.
- **Offline copy**: months already viewed, kept by the app itself for reading without a connection.
- **Browser copy**: answers that the browser keeps on its own. The app does not need them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After sign-out, account deletion or a session that ended, 0 answers with financial data are stored on the device.
- **SC-002**: After each sign-in attempt, 0 counts older than one hour exist.
- **SC-003**: After account deletion, 0 counts for this account exist.
- **SC-004**: 100 % of the data answers checked online forbid storing.
- **SC-005**: All existing tests for offline reading and the attempt limit pass unchanged.

## Assumptions

**Decisions confirmed by the owner's approval on 2027-01-02**

- **Old counts are deleted when someone signs in, not by a timer.** The last counts therefore stay until the next attempt, usually up to 30 days, because a session lasts that long. A timer would guarantee one day, but it needs a scheduled job with its own access to the app. For one household, that is more than the remaining data justifies.
- **A session that ended by itself is treated like a sign-out** (FR-004). Today the offline copy stays in that case. Feature 001 does not name this case, so this is an addition.
- **No screen changes its appearance**, so there are no drafts of screens.
- **One pull request**, directly into `main`. The correction is only online after the owner starts a release.

**Out of scope**, found during the check, each needs its own specification

- **The security log keeps entries of a deleted account.** Its earlier entries still carry the internal numbers of the account and household and the fingerprint of the network address. The data model of feature 001 says that the numbers are emptied. Correcting it needs a change to the database and a decision, because the log may not be changed (Article VIII).
- **Changes have no limit.** The constitution requires a limit for all requests that change data. Only the limit for signing in, registration, the confirmation link and account deletion is in use.
- **Ended sessions stay in the database** until the account is deleted. They hold no usable access.

**Dependencies**

- Pull request 25 (documentation of feature 012) can be merged before or after this one.
- The change concerns signing in, so a person must review the pull request.
