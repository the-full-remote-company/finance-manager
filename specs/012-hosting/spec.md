# Feature Specification: Put the app online for one household

**Feature Branch**: `claude/project-thread-nw34b0`

**Created**: 2026-12-27

**Status**: Implemented on 2027-01-02 (approved on 2026-12-27). Still open: the speed after a long break (SC-003), and for the owner T026, T042 and T048, see [verification.md](./verification.md).

**Input**: Owner, 2026-12-27: "Let's go with option 1. Let's definitely close registration for now.
Please check the deployment option upfront." Option 1 is Vercel's free plan with a free Neon
database, both in Frankfurt.

## Clarifications

### Session 2026-12-27

- Q: How does registration stay closed without blocking further development? → A: By a feature flag. The owner can open the app without changing code, once the points under "The household exception" are settled. Development goes on as before.
- Q: Does the data from the owner's computer move online? → A: No. Nothing is copied to Neon. The owner enters the data by hand.
- Q: How does the owner get an account without e-mails? → A: Proposed: by a command that the owner runs once on their own computer (User Story 3).
- Q: Does merging put a version online? → A: No. The owner starts it by hand, with one specific action that puts the latest `main` online.
- Q: A specification can consist of several pull requests. How is an incomplete feature kept offline? → A: Proposed: its pull requests are merged into a branch of the feature first. Only the complete feature is merged into `main`.
- Q: Is the constitution weakened? → A: No. There is only an exception while just the owner's household uses the app. The owner is reminded of it when they want to open the app.
- Q: One budget for several accounts, and a forgotten password? → A: Both go on the list of future features.

## Background

The app runs only on the owner's computer today. For a while, one household will use it. Cost
matters most: about 15 € a month was too expensive, because the spreadsheet used before cost nothing.
No computer at home can stay on.

The deployment was checked on 2026-12-27, before this specification, without an account, a
database or real data:

| Question | Result |
|---|---|
| Can Vercel run the app? | Yes, as a temporary deployment. The sign-in page opened and the server part answered from Frankfurt. |
| Do the SHA-256 commits of the repository matter? | Not when the finished build is uploaded. The direct connection of Vercel to the repository was not tested. A report from June 2026 says it failed for such a repository on GitLab. |
| Does the app have to change? | Yes. The password library was missing from the build, so every request to the server failed. One added dependency corrected this in a test copy. |
| Do registration and sign-in work in that build? | Yes, on a test machine with a local test database. |
| Not checked | Neon, and the release action at GitHub. Both need accounts of the owner. |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Use the app from anywhere (Priority: P1)

The owner opens the app on a phone or a computer, at home or on the go, and signs in. No own
computer has to be switched on.

**Why this priority**: This is the purpose of the feature.

**Independent Test**: Open the public address on a phone in the mobile network, sign in to a test
account and enter a commitment. It appears on a computer.

**Acceptance Scenarios**:

1. **Given** a phone in the mobile network, **When** the owner opens the address, **Then** the sign-in page appears over an encrypted connection.
2. **Given** a signed-in owner, **When** they save a commitment on the phone, **Then** they see it on the computer after loading the page again.
3. **Given** nobody has used the app for some hours, **When** the owner opens it, **Then** the first page may take a few seconds, but it appears without an error.

---

### User Story 2 - Registration stays closed until the owner opens it (Priority: P1)

A stranger finds the address. They see the sign-in page, but they cannot create an account. The
owner can open the app later with a feature flag, without changing code.

**Why this priority**: The owner decided this. The app must not be reachable from the internet
before it is in place.

**Independent Test**: With registration closed, open the registration page and also send a
registration directly to the server. No account is created. Then open it on a test version and
register.

**Acceptance Scenarios**:

1. **Given** registration is closed, **When** someone opens the sign-in page, **Then** there is no link to register.
2. **Given** registration is closed, **When** someone opens the address of the registration page, **Then** it says that no new accounts can be created and leads to the sign-in page.
3. **Given** registration is closed, **When** someone sends a registration directly to the server, **Then** it is refused, and the answer is the same whether or not the e-mail address has an account.
4. **Given** the flag is missing or misspelled, **When** the app starts online, **Then** registration is closed.
5. **Given** local development and the automatic tests, **When** the flag is on there, **Then** registration works as today.
6. **Given** the household exception is still in force, **When** the owner switches the flag on for the online app and puts a version online, **Then** the action stops before anything changes. It says that the exception was made only for the household and lists what is missing (FR-020).
7. **Given** the points on that list are settled and recorded, **When** the owner starts the action again, **Then** the app goes online with open registration.

Images: [sign-in page](./preview/phone-sign-in.png) and
[registration page](./preview/phone-register-closed.png) on a phone,
[sign-in page](./preview/computer-sign-in.png) and
[registration page](./preview/computer-register-closed.png) on a computer.

---

### User Story 3 - The owner sets up their own account (Priority: P1)

The owner runs a command on their computer and enters a name, an e-mail address and a password. The
account exists online at once and is empty. The owner signs in and enters their data by hand.

**Why this priority**: Without it, nobody could sign in while registration is closed.

**Independent Test**: With registration closed, create an account with the command, sign in on a
phone and see an empty overview.

**Acceptance Scenarios**:

1. **Given** registration is closed, **When** the owner runs the command, **Then** the account is created and confirmed without an e-mail, and they can sign in.
2. **Given** the owner enters the password, **When** they type it, **Then** it is not shown and not stored in the history of the terminal.
3. **Given** an e-mail address that already has an account, **When** the owner runs the command, **Then** it says so and changes nothing.
4. **Given** the new account, **When** the owner signs in for the first time, **Then** it contains no data from their computer.

---

### User Story 4 - The owner puts a version online by hand (Priority: P2)

The owner merges changes as often as they like. Nothing changes online. When they want to release,
they press one button at GitHub, and the latest `main` goes online.

**Why this priority**: The first version could be put online step by step, but later ones need a
safe and simple way.

**Independent Test**: Merge a small visible change and see that the online app stays the same. Start
the action and watch the change appear. Then try it with a failing check.

**Acceptance Scenarios**:

1. **Given** a merge into `main`, **When** the owner does nothing else, **Then** the online app does not change.
2. **Given** the latest `main` passed all checks, **When** the owner starts the action "Release to production", **Then** it goes online without further steps, and the action shows which version is online.
3. **Given** a check of the latest `main` failed or is still running, **When** the owner starts the action, **Then** it stops, says why, and the online app does not change.
4. **Given** a database change fails, **When** the action runs, **Then** the previous version stays online and the owner is told.
5. **Given** a pull request, also one from a stranger, **When** its checks run, **Then** it has no access to the online data or to any key.
6. **Given** a feature with several pull requests of which only some are merged, **When** the owner starts the action, **Then** nothing of this feature goes online.
7. **Given** the same unfinished feature, **When** an urgent correction is merged into `main` and released, **Then** only the correction goes online.
8. **Given** a faulty new version, **When** the owner follows the instructions, **Then** the previous version is online again.

---

### User Story 5 - A lost database can be restored (Priority: P1)

Something deletes or damages the data. The owner restores yesterday's state from their own copy.

**Why this priority**: The free database can only go back 6 hours. Real data must not go online
before this works.

**Independent Test**: Make a copy of an online test database, restore it into an empty database
and compare all amounts.

**Acceptance Scenarios**:

1. **Given** the owner's Mac is on and online, **When** a day has passed since the last copy, **Then** a new encrypted copy is saved on it automatically.
2. **Given** the Mac was off for several days, **When** it is on again, **Then** the missed copy is made.
3. **Given** the last copy is older than 7 days, **When** the owner uses the Mac, **Then** they get a notice.
4. **Given** a copy, **When** the owner follows the written instructions, **Then** they have a working database with the same data.

### Edge Cases

- A limit of a free plan is reached: the app can be unavailable until the limit resets. No costs arise. Months already loaded can still be read offline.
- The connection to the database drops while it sleeps: the next request connects again and shows no error.
- The owner forgets the password: the app has no function for this. The instructions describe how to set a new one with access to the database.
- The account is deleted in the app: it also has to disappear from the copies, at the latest when they expire (FR-011).
- Somebody else in the household wants an own account: the owner can create it with the same command. It has its own separate budget.
- The flag is changed directly at Vercel, past the action: registration stays closed as long as the exception is in force.

## Requirements *(mandatory)*

### Functional Requirements

**Online operation**

- **FR-001**: The app MUST be reachable from the internet, only over encrypted connections.
- **FR-002**: The app's server part and the database MUST run in Frankfurt.
- **FR-003**: Running costs MUST be 0 €. No service may charge automatically when a limit is reached.
- **FR-004**: The separation of the workspaces by the database MUST be proven on the online database before real data arrives (constitution, Article I).
- **FR-005**: The app MUST still build and run without Vercel and Neon, and the automatic checks MUST prove it (Article VII).

**Registration**

- **FR-006**: Registration MUST be controlled by a feature flag. It MUST be closed unless the flag is switched on explicitly. Opening it MUST NOT need a change of the code.
- **FR-007**: A closed registration MUST be refused by the server, not only hidden on the pages. The refusal MUST NOT reveal whether an e-mail address has an account.
- **FR-008**: Because the change concerns authentication, its tests MUST be written first (Article III) and a person MUST review it.

**Data**

- **FR-009**: A daily encrypted copy MUST be stored outside Vercel and Neon, on the owner's Mac.
- **FR-010**: Restoring a copy MUST be tested once before real data goes online.
- **FR-011**: Copies MUST be deleted after 30 days. This period MUST be documented (Article VIII).
- **FR-012**: No data from the owner's computer may be copied to the online database. It MUST start empty.
- **FR-013**: The owner MUST be able to create a confirmed account with a command, also while registration is closed. This MUST NOT be possible over the internet without the key of the database.

**Deployment**

- **FR-014**: A version MUST go online only when the owner starts the action by hand. A merge MUST NOT start it.
- **FR-015**: The action MUST use the latest `main` and MUST refuse it if a check failed or is not finished. Database changes MUST be applied before the new version.
- **FR-016**: Keys MUST be available only to this action on `main` and on the owner's own computer (for the copies and the account), never to pull requests, and MUST NOT appear in the public repository or its logs.

**Rules of the project**

- **FR-017**: A decision record MUST state the hosting choice, the region, the dependence on the providers and the cost of leaving them (ADR 0002, Article VII).
- **FR-018**: The household exception below MUST be recorded before real data goes online.
- **FR-019**: Vercel, Neon and their purpose and location MUST be recorded as processors before they receive personal data (Article VIII).
- **FR-020**: As long as the exception is in force, registration online MUST stay closed, even if the flag is on. The action MUST then stop and remind the owner that the exception was only for the household, with the list below.
- **FR-021**: `main` MUST contain only complete features. The pull requests of a specification that has more than one MUST be merged into a branch of that feature. One last pull request merges the complete feature into `main`. A specification with a single pull request goes directly to `main`. The README MUST describe this.
- **FR-022**: The same checks MUST run for pull requests into a feature branch as for those into `main`.
- **FR-023**: The repository MUST contain a list of future features. It starts with "One budget for several accounts" and "Forgot password".

### The household exception

The wording of Articles VII and VIII stays as it is, and EU hosting stays the rule. The constitution
allows a deviation only through a decision record, so the exception gets its own record, and the
constitution refers to it in one new section, "Temporary exceptions" (version 1.2.0).

| | Content of the exception |
|---|---|
| Deviates from | Article VIII, "Data MUST be stored and processed in the EU", and Article VII, which calls the free tier of Vercel temporary |
| Allows | Vercel and Neon, two US companies. The database and the app's server part run in Frankfurt. Both companies are subject to US law, and some of Neon's partners may process data outside the EU. |
| Applies | only while the owner's household alone uses the app, and the use is not commercial |
| Ends | when the owner wants to open the app for others |

Before the app is opened, these points have to be settled and recorded:

1. Hosting that follows Article VIII, or a new decision about it.
2. A plan that allows the use. Vercel's free plan is only for personal or non-commercial use.
3. A provider for the confirmation e-mails, and e-mails that are sent reliably online.
4. A privacy policy and an imprint, after an examination of what the law requires.
5. A function for forgotten passwords.

### Key Entities

- **Registration flag**: on or off. Off if nothing is set.
- **Household exception**: in force or ended, with the points that have to be settled first.
- **Release**: the version of `main` that the owner put online, with its time.
- **Copy**: the complete encrypted content of the online database at one time, with its date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The bills of Vercel and Neon are 0 € after the first full month.
- **SC-002**: 100% of the registration attempts against the online app are refused while registration is closed.
- **SC-003**: After a break of several hours, the first page appears within 10 seconds.
- **SC-004**: A restored copy shows the same amounts as the original in 100% of the compared months.
- **SC-005**: A release needs one manual action and is online within 15 minutes.
- **SC-006**: All existing tests pass, except those whose expectation changes because of the closed registration.
- **SC-007**: After a merge without a release, the online app is unchanged in 100% of the cases.

## Assumptions

**Decisions that the owner confirms by approving this specification**

- **The household exception as described above**, and the list of points before opening. The reminder stops the release until they are settled.
- **The owner creates their account with a command**, not on the registration page.
- **The household shares this one account.** The app cannot share one budget between two accounts yet. This is on the list of future features.
- **No e-mails are sent online for now.** They are only needed to confirm new accounts. This saves a third provider. It must be added before registration is opened.
- **The copies are stored on the owner's Mac**, whose disk is encrypted. They are only as recent as the last day on which the Mac was on.
- **Features with several pull requests get their own branch**, beginning with this one.
- **The free address of Vercel is used**, not an own domain. A domain can be added later.
- **The release action is a button at GitHub** ("Actions", "Release to production", "Run workflow"), so it also works without the owner's computer.

**Out of scope**

- Settling the points that are needed before the app is opened for others.
- E-mails online, a forgotten-password function and one budget for several accounts.
- Copying data between the owner's computer and the online app.
- An own domain, monitoring and test versions for pull requests.

**Dependencies**

- The owner creates the accounts at Vercel and Neon and enters the keys at GitHub. No key is sent in a chat.
- The repository has to stay public. Vercel's free plan does not deploy from private repositories of an organization. Whether this also applies to an uploaded build was not checked.
- Neon and the release action at GitHub are tested with made-up data as the first step of the implementation. If one of them fails, the owner decides again before anything else is built.
