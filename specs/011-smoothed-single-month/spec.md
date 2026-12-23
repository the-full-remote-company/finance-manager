# Feature Specification: Spread the amount of a single month in the smoothed view

**Feature Branch**: `claude/project-thread-q7hqnl`

**Created**: 2026-12-23

**Status**: Implemented on 2026-12-23 (approved on 2026-12-23). Still open: adapting the plan of feature 010 after the merge, see [verification.md](./verification.md).

**Input**: Request of the owner, 2026-12-23: a specification for the error found while planning
feature 010. In the view "Geglättet", an amount that was changed for a single month is not spread
over the whole period.

## Background

The owner can replace the amount of a commitment for one month ("Monatsüberschreibungen"). For a
commitment that is not monthly, this is only possible in a month in which it is due. The view
"Geglättet" should then divide the replaced amount over all months of that period, as it does with
every other amount. Today it does so only in the due month itself. The other months still show the
share of the normal amount.

Measured on 2026-12-23 on `main`, with made-up amounts, a normal amount of 300 € and a single
charge of 600 €:

| Commitment | "Geglättet" today | Correct |
|---|---|---|
| Quarterly | 200 € · 100 € · 100 € = **400 €** | 200 € · 200 € · 200 € = **600 €** |
| Yearly | 50 €, then eleven times 25 € = **325 €** | twelve times 50 € = **600 €** |

Expenses, reserves and income are all affected. So are the totals of the categories, the shares of
income and the rest of those months. "Kassenwirksam" is correct: 600 € in the due month and nothing in
the others. The transfers use the cash amounts and are not affected.

This contradicts feature 001: the smoothed amounts of a complete period must add up exactly to the
charge (FR-028, SC-002), and a single amount takes precedence over the normal one (FR-022). No
existing test combines a single amount with a rhythm that is not monthly.

A second, rarer error belongs to the same rule. If the rhythm or the due month of a commitment is
changed later, a single amount can remain in a month in which nothing is due any more. In one
case, when the commitment starts in exactly that month, "Geglättet" still uses it. "Kassenwirksam"
does not. Correcting only the first error would spread this wrong amount over more months.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A changed charge is spread over its whole period (Priority: P1)

The owner's quarterly insurance costs 600 € instead of 300 € once. They enter this for the due
month. In "Geglättet", each of the three months now shows 200 €. The next quarter shows 100 € again.

**Why this priority**: This is the error. The months after the due month show too much or too
little money left, and the owner plans with it.

**Independent Test**: Replace the amount of one due month of a quarterly commitment and compare
every month of the period in both views with the table above.

**Acceptance Scenarios**:

1. **Given** a quarterly expense of 300 € that is due in January, **When** the owner sets January to 600 €, **Then** "Geglättet" shows 200 € in January, February and March, and 100 € in December and April.
2. **Given** the same commitment, **When** the owner looks at "Kassenwirksam", **Then** January shows 600 €, February and March show nothing and April shows 300 €, as today.
3. **Given** the same commitment, **When** the owner removes the single amount, **Then** all three months show 100 € again.
4. **Given** a single amount of 100 € for a quarterly commitment, **When** the three months are added up, **Then** the sum is exactly 100,00 €.
5. **Given** a single amount of 0 €, **When** the owner looks at "Geglättet", **Then** all three months show 0 €.
6. **Given** a reserve or an income instead of an expense, **When** its amount is replaced for one due month, **Then** it is spread in the same way.
7. **Given** a month of that period, **When** the owner opens the overview and the monthly plan, **Then** both show the same amounts, and the totals and the rest match them.

---

### User Story 2 - A leftover amount does not count (Priority: P2)

The owner set a single amount for January and later moved the due month to March. Nothing is due in
January any more, so neither view uses that amount.

**Why this priority**: It is rare, but it concerns the same rule, and the correction of User Story 1
would make it worse.

**Independent Test**: Set a single amount for the first month of a monthly commitment, change it to
quarterly with a later due month, and compare the months in both views.

**Acceptance Scenarios**:

1. **Given** a monthly commitment of 300 € that starts in January, with a single amount of 600 € for January, **When** the owner changes it to quarterly and due in March, **Then** "Geglättet" shows 100 € in January and February.
2. **Given** the same commitment, **When** the owner opens it, **Then** the single amount is still listed and can be removed.
3. **Given** the same commitment, **When** the owner moves the due month back to January, **Then** the single amount counts again.

### Edge Cases

- The contract ends in the middle of the period: the months until the end show the unchanged share of the single amount, the rest is dropped (feature 001, FR-028a).
- The due month lies before the 24 months that can be viewed, for example with a yearly commitment: its single amount still counts in the visible months of that period.
- Two periods in a row have a single amount each: each amount counts only in its own period.
- The normal amount changes in the middle of the period: the single amount still counts for the whole period.
- Monthly and one-off commitments: nothing changes.
- The device is offline: months that were saved before the correction show the old amounts until they are loaded again online.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In "Geglättet", a single amount for a due month MUST replace the charge of its whole period and MUST be divided over all months of that period.
- **FR-002**: The shares of one complete period MUST add up exactly to the single amount, to the cent.
- **FR-003**: A single amount MUST NOT change any month outside its period.
- **FR-004**: A single amount for a month in which the commitment is not due MUST NOT count in either view. It MUST stay stored, listed and removable.
- **FR-005**: The rule MUST be the same for expenses, reserves and income, and for every rhythm.
- **FR-006**: "Kassenwirksam", the transfers and all stored data MUST NOT change.
- **FR-007**: For both errors, a test that fails with today's behaviour MUST exist before the correction (constitution, Article III). It MUST check the same path that the screens use, because the calculation alone is already correct for User Story 1.
- **FR-008**: An end-to-end test MUST enter a single amount and check a later month of the same period in "Geglättet".

### Key Entities

- **Single amount** (Monatsüberschreibung): replaces the charge of one commitment in one month.
- **Period**: the months from one due month to the month before the next one, for example three months for a quarterly commitment.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For quarterly, half-yearly and yearly commitments with a single amount, the difference between the sum of "Geglättet" and the charge in "Kassenwirksam" over a complete period is 0 cents.
- **SC-002**: Commitments without a single amount show the same amounts as before in 100% of the compared months, in both views.
- **SC-003**: All existing tests pass unchanged.

## Assumptions

**Decisions confirmed by the owner's approval on 2026-12-23**

- **Amounts that are already visible change, also in past months.** This concerns only "Geglättet", and only commitments that are not monthly and have a single amount. The new amounts are the correct ones. The app does not show a notice about it.
- **The leftover amount (User Story 2) is part of this feature**, because the correction would otherwise make that error bigger.
- **No screen changes its appearance.** The existing explanation below "Geglättet" already describes the correct behaviour, so there are no drafts of screens.

**Out of scope**

- Deleting or marking leftover single amounts when the rhythm or the due month changes.
- The amount in the list of commitments, which is the charge and not a smoothed share.
- The twelve-month chart of feature 010.

**Dependencies**

- Feature 010 plans a chart that must match the overview to the cent. This correction should be merged before that chart is built, and the plan of 010 then has to follow the corrected rule.
- The change concerns money, so a person must review the pull request.
