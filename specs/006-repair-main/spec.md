# Feature Specification: Repair `main`

**Feature Branch**: `006-repair-main`

**Created**: 2026-12-17

**Status**: Implemented on 2026-12-17 (approved on 2026-12-17)

**Input**: User description: "Repair main. The transfers page must always show the figures of the
selected month; today it can show a neighbouring month's figures. The checks on main that are red
for reasons outside the design system release (004) and the phone layout must be green again."

## Background

Three of the eight checks on `main` are red. While looking for the causes, defects were found that
no check reports. All of this was measured on 2026-12-17.

**Wrong figures on the screen.** Reproduced with test data: one expense of 900,00 € that starts in
December 2026 and is transferred to another account.

| Page | What the user does | Expected | Shown today |
|---|---|---|---|
| Dashboard, plan | Goes to November, the answer is slow | No figures yet | December's 900,00 € under "November 2026" |
| Dashboard, plan | Goes back to December before November has arrived | 900,00 € | 0,00 €, and it stays that way |
| Dashboard, plan | Goes to November, it cannot be loaded | A notice, no figures | The notice, and December's 900,00 € below it |
| Transfers | Opens December, a neighbouring month answers last | 900,00 € to the other account | "Nothing to transfer" |
| Dashboard, plan | Has no income and 900,00 € of expenses | 900,00 € are missing | "Verfügbar 900,00 €", in red |
| Amount history | Opens an income of 3.000,00 € | An income | `-3.000,00 €`, like an expense |

**Red checks.**

| Check | Cause | Solved by |
|---|---|---|
| Vulnerability scan | 8 known vulnerabilities (2 critical, 3 high, 3 moderate) in 4 third-party packages | This feature |
| Type check, lint, format | 1 finding in the code check | This feature |
| | 22 files with inconsistent formatting. This part never runs, because an earlier part fails | This feature |
| | 68 findings in the style check | 004 |
| End-to-end tests | 21 runs fail for other reasons than contrast or phone layout | This feature |
| | 25 runs fail because of text contrast | 004 |
| | 7 runs fail because of the phone layout | The phone layout specification |

Seven of the eight vulnerabilities are in tools used for developing, testing and building the app.
Both critical ones are among them: one only concerns Windows, the other a development server that
is open to the network.

Of the 21 runs, 10 fail because the app no longer shows something that was promised: the notice
deadline in the commitment list (4) and the page title of the dashboard (6). The other 11 look for
the old screens or for a text that now exists twice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - I always see the month I selected (Priority: P1)

A user goes through the months on the dashboard, in the monthly plan or on the transfers page. The
figures always belong to the month named above them. While a month is loading, or when it cannot be
loaded, the page says so and shows no figures of another month.

**Why this priority**: People move real money based on these figures. A wrong figure under the right
month looks trustworthy and is noticed by nobody.

**Independent Test**: Delay or block the answer for one month, change months quickly, and compare
figures and month on all three pages.

**Acceptance Scenarios**:

1. **Given** the transfers page, **When** a neighbouring month answers after the selected one, **Then** the selected month's transfers stay on the screen.
2. **Given** any of the three pages, **When** the user selects a month whose figures have not arrived, **Then** no figures of another month are shown, and the page says that it is loading.
3. **Given** any of the three pages, **When** the user changes months several times before the answers arrive, **Then** the page ends with the figures of the month selected last, in whatever order the answers arrive.
4. **Given** any of the three pages, **When** the selected month cannot be loaded, **Then** the page says so and shows no figures.
5. **Given** the dashboard or the plan, **When** the user switches between "Kassenwirksam" and "Geglättet" before the answer arrives, **Then** the figures belong to the view selected last.

---

### User Story 2 - I can tell a surplus from a shortfall (Priority: P1)

A user whose expenses exceed the income sees that money is missing, also without seeing the colour.
An income appears as an income everywhere.

**Why this priority**: "Verfügbar 900,00 €" says the opposite of the truth to anyone who does not
notice or cannot see the red background. Feature 001 forbids this (FR-043).

**Independent Test**: Create a month with a shortfall and an income with a history, and read both
screens in black and white and with a screen reader.

**Acceptance Scenarios**:

1. **Given** a month without income and with 900,00 € of expenses, **When** the dashboard or the plan is shown, **Then** the card reads "Fehlbetrag" and `-900,00 €`.
2. **Given** a month with a surplus or with exactly 0,00 €, **When** the dashboard or the plan is shown, **Then** the card reads "Verfügbar" and the amount without a minus, as today.
3. **Given** an income, **When** its amount history or its single-month amounts are shown, **Then** they appear with the direction and sign that the commitment list uses for an income.

---

### User Story 3 - The commitment list tells me what I need to know (Priority: P2)

A user sees the notice deadline and the description of a commitment in the list, without opening it.
The dashboard has a title again, like the other pages.

**Why this priority**: Both were promised in feature 001 and were lost in the redesign of feature
003. The notice deadline is the field that prevents money being wasted on a contract nobody wants.

**Independent Test**: Create a commitment with a deadline and a description, and find both in the
list at a computer's width.

**Acceptance Scenarios**:

1. **Given** a commitment with a notice deadline, **When** the list is shown, **Then** the deadline appears in German notation, however far away it is.
2. **Given** a commitment with a description, **When** the list is shown, **Then** the description can be read completely without leaving the list.
3. **Given** a commitment with neither, **When** the list is shown, **Then** it looks as it does today.
4. **Given** the dashboard, **When** it is shown or read out by a screen reader, **Then** its title is "Übersicht".

---

### User Story 4 - A red check means something (Priority: P2)

A maintainer or an agent opens a pull request and sees which parts pass. What still fails is on a
list with its reason, so that a new failure is noticed at once.

**Why this priority**: As long as everything is always red, nobody notices when something breaks.
The wrong figures above went unnoticed this way.

**Independent Test**: Run all checks on the finished branch and compare the failures with the list.
Break one thing on purpose and see the matching check turn red.

**Acceptance Scenarios**:

1. **Given** the finished branch, **When** the vulnerability scan runs, **Then** it passes with the same threshold as today.
2. **Given** the finished branch, **When** type check, code check, style check and formatting run, **Then** each reports its own result, and only the style check fails.
3. **Given** the finished branch, **When** the end-to-end tests run, **Then** every remaining failure is caused only by text contrast or the phone layout and is on the list.
4. **Given** a pull request with a wrongly formatted file, **When** its checks run, **Then** the formatting check fails, whatever the other checks say.

### Edge Cases

- The month at the first or last position of the planning period has only one neighbour.
- The user leaves the page while a month is loading.
- A month that was loaded before and is viewed again while offline shows its own figures and the time they were retrieved, as today.
- A month without any amounts is different from a month that could not be loaded. The two must not look the same.
- The scroll position stays when the month changes, also while the new month is loading.
- A shortfall of one cent is a shortfall.
- A very long description, or one with a very long word, does not push other columns out of the list.
- A new vulnerability may become known at any time and turn the scan red again, without any change in the app.

## How the visible changes will look

Existing styles are used, and nothing new is designed.

| Place | Today | Afterwards |
|---|---|---|
| Dashboard | No title | "Übersicht" at the top, in the same style as "Verpflichtungen" on the commitment list |
| Dashboard and plan, shortfall | "Verfügbar", `900,00 €`, red | "Fehlbetrag", `-900,00 €`, red |
| Dashboard, plan, transfers while loading | Another month's figures | The month's name and a short line that says it is loading |
| Transfers, month cannot be loaded | Another month's figures or nothing | A notice in the same style as on the dashboard |
| Commitment list | Name, account, and a mark if the deadline is within 30 days | The same, and below it one small line each for "Kündigungsfrist: 27.12.2026" and the description, if there are any |
| Amount history of an income | `-3.000,00 €` | The amount as an income, as in the commitment list |

On a phone, the new lines in the commitment list stay invisible until the phone layout is repaired,
like the names of the commitments today.

## Requirements *(mandatory)*

### Functional Requirements

**The selected month**

- **FR-001**: The dashboard, the monthly plan and the transfers page MUST only show figures that belong to the selected month and, where there is a choice, to the selected view.
- **FR-002**: FR-001 MUST hold for every order in which answers arrive, and after any number of quick changes.
- **FR-003**: While the figures of the selected month are missing, the page MUST say that they are loading. This MUST also be announced to screen readers.
- **FR-004**: When the selected month cannot be loaded, the page MUST say so and MUST NOT show figures or call the month empty.
- **FR-005**: A neighbouring month that was loaded in advance MUST still appear at once, as today.

**Sign and direction**

- **FR-006**: A negative remaining amount MUST be shown with a minus and the word "Fehlbetrag", on the dashboard and in the plan.
- **FR-007**: Stored amounts and single-month amounts of a commitment MUST be shown with the direction of that commitment.
- **FR-008**: The stored figures and their calculation MUST NOT change.

**Promised information**

- **FR-009**: The commitment list MUST show the notice deadline and the complete description of every commitment that has them.
- **FR-010**: The dashboard MUST have a visible page title.
- **FR-011**: Every text added by this feature MUST reach a contrast of 4.5:1 and MUST NOT add a finding to the accessibility scans.

**Checks**

- **FR-012**: The app MUST contain no third-party package with a known vulnerability of moderate severity or higher. The threshold MUST stay as it is, and no vulnerability may be ignored.
- **FR-013**: Only the updates needed for FR-012 belong to this feature.
- **FR-014**: The finding of the code check MUST be solved in the code. No rule may be switched off.
- **FR-015**: All files MUST follow the formatting rules, and the list of exempt files MUST NOT grow. Formatting MUST NOT change behaviour and MUST be kept separate from all other changes, so that it can be reviewed apart.
- **FR-016**: Type check, code check, style check and formatting MUST each report their own result in a pull request, even when another one fails.
- **FR-017**: Tests that look for old screens MUST be brought in line with the current ones. Each MUST still check everything it checked before. No test may be deleted, skipped or weakened.
- **FR-018**: The end-to-end runs that still fail afterwards MUST be recorded with their cause and the specification that will solve them.

**Working method**

- **FR-019**: For every defect in User Stories 1 to 3, a test MUST first be seen to fail for the right reason.
- **FR-020**: The uncommitted repairs on `claude/cranky-colden-07ba29` MUST be checked against this specification before any part is used.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all tested orders of arrival, on 3 of 3 pages, 0 figures of another month are shown.
- **SC-002**: 100% of months with a shortfall are recognisable without colour.
- **SC-003**: 100% of commitments with a deadline or a description show it in the list at a computer's width.
- **SC-004**: The vulnerability scan reports 0 vulnerabilities from moderate severity upwards (today 8).
- **SC-005**: The code check reports 0 findings (today 1), and 0 files are wrongly formatted (today 22).
- **SC-006**: At most 41 end-to-end runs fail (today 53). Each of them fails only because of contrast or the phone layout.
- **SC-007**: No test that passes today fails afterwards, and no accessibility scan reports a new kind of finding.

## Assumptions

**Decisions made for this draft, to be confirmed or changed at approval**

- **All three pages are repaired, not only the transfers page.** They have the same defect. The existing repair covers only transfers.
- **User Story 2 is included.** No check reports it, but it concerns wrong statements about money on the same screens, and no other specification covers it.
- **The notice deadline and the dashboard title are restored**, instead of removing the tests that look for them. Feature 003 does not say that they should disappear.
- **The four checks report separately (FR-016).** Part of this is also planned in 004 (FR-009), which will be shortened accordingly. Without it, the type check, code check and formatting would stay hidden behind the red style check.
- **Formatting is included**, as the owner agreed on 2026-12-17.

**Other assumptions**

- **`main` will not be completely green afterwards.** The vulnerability scan, the type check, the code check and the formatting pass. The style check stays red until 004, and the end-to-end check until 004 and the phone layout are done.
- The limit of 41 in SC-006 comes from a trial run with the existing repairs on an older version of `main`. Some tests stop at their first problem, and once that is solved, contrast or the phone layout appears behind it.

**Out of scope**

- Text contrast, typefaces and the 68 style findings (004), the phone layout, and a new design (design foundation).
- Updates of third-party packages without a known vulnerability. Five automatic update requests are open, and at least two of them concern packages from FR-012.
- Two deleted but uncommitted files, `docs/keyboard-traversal.md` and `docs/pr-description.md`. The owner has to decide about them.
- Making checks mandatory for merging. Only the owner can change that setting.

**Dependencies**

- Fixed versions of the four affected packages are available.
- The constitution requires a human review for changes to monetary calculations. This feature changes only how amounts are shown (FR-008), but the owner should still review User Stories 1 and 2 personally.
