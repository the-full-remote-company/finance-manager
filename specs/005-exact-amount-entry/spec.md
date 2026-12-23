# Feature Specification: Store Typed Amounts Exactly as Meant

**Feature Branch**: `005-exact-amount-entry`

**Created**: 2026-12-17

**Status**: Implemented on 2026-12-17. Not tested on a real phone, and the time for SC-004 was not measured (decision of the owner)

**Input**: User description: "Amounts typed in German notation must be stored exactly as meant. Today "3.000,00" is stored as 3,00 €, on the new-commitment form, the amount-change form and the single-month override form. Amounts that cannot be read unambiguously must be refused with an explanation instead of being stored wrongly, and the owner must be able to find amounts that may already have been stored wrongly."

## Background

The app shows amounts in German notation (`3.000,00 €`) but does not understand that
notation when someone types it. Measured on 2026-12-17 with the reading rule that all
three forms use today:

| Typed | Meant | Stored today |
|---|---|---|
| `3000,00` | 3.000,00 € | 3.000,00 € (correct) |
| `3.000,00` | 3.000,00 € | **3,00 €** |
| `3.000` | 3.000,00 € | **3,00 €** |
| `3.456,78` | 3.456,78 € | **3,46 €** |
| `1 000,00` | 1.000,00 € | **1,00 €** |
| `12,345` | unclear | **12,35 €**, rounded without a word |
| `12abc` | unclear | **12,00 €** |

No message appears in any of these cases. The wrong figure then flows into the monthly
totals and into the transfer instructions, on which the owner acts with real money.

Two related facts shape this feature:

- **A stored amount cannot be edited.** The app offers only "add an amount" and "remove an
  amount". If a commitment has a single amount, it can neither be removed nor replaced for
  the same month. The owner has to delete the commitment and enter it again. Feature 001
  (User Story 2, scenario 4) already requires that an amount can be edited.
- **The automated tests missed the defect.** One test types `3.000,00` but never checks
  which amount was stored.

## Clarifications

### Session 2026-12-17

- Q: Have you, or anyone else, already typed real amounts into this app that you want to keep? → A: No. The app is not in production yet, so everything stored so far counts as test data. The one-time list of possibly damaged amounts is not needed.
- Q: Should the app accept a point as the decimal separator, so that `12.50` is read as 12,50 €? → A: Yes, as in Finanzfluss Copilot: a typed point immediately becomes a comma, and a value can contain only one comma. A thousands separator can therefore not be typed, only pasted.
- Q: When you correct an amount, should the correction also change past months? → A: Every stored amount can be edited by hand, including amounts from the past. The app never changes another stored amount by itself.
- Q: Should the app show the amount it understood next to the field while you type? → A: No, not for now. The field shows what was entered, and a message appears only when the amount cannot be read.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The amount I type is the amount that is stored (Priority: P1)

The owner types their salary as `3000` or pastes `3.000,00 €` from their payslip. The app
stores and shows 3.000,00 €. A typed point turns into a comma at once, so the owner sees
immediately that it separates cents and not thousands. If the app cannot be sure what was
meant, it says so next to the field and stores nothing.

**Why this priority**: A budget planner that silently stores a thousandth of an income is
worse than one that refuses the entry. Everything the app calculates rests on this.

**Independent Test**: Type every example from the rules below into each of the three
forms. Compare what is stored, or the message shown, with the expected result.

**Acceptance Scenarios**:

1. **Given** the form for a new commitment, **When** the owner pastes `3.000,00 €` and saves, **Then** the commitment shows 3.000,00 € in the list, on the dashboard and in the monthly plan.
2. **Given** the form for adding an amount, **When** the owner types `3456.78` and saves, **Then** the field shows `3456,78` and the amount history shows 3.456,78 €.
3. **Given** the form for a single month, **When** the owner types `1250` and saves, **Then** that month shows 1.250,00 €.
4. **Given** any of the three forms, **When** the owner types `3.000` key by key and tries to save, **Then** the field shows `3,000`, nothing is stored, and a message at the field says that thousands are typed without a separator, for example `3000`.
5. **Given** a person who uses a screen reader, **When** an amount is refused, **Then** the message is announced and is connected to the field.

---

### User Story 2 - I can edit a stored amount by hand (Priority: P2)

The owner notices that they entered their salary as 300 € instead of 3.000 € in January.
They open the commitment, edit that amount, and save. They do not have to delete and
re-enter the commitment. Every other stored amount stays as it was.

**Why this priority**: Typing errors happen even when the app reads every amount
correctly, and feature 001 already promised this. Reading amounts correctly comes first.

**Independent Test**: Create a commitment with a single amount, edit the amount, and check
the months it applies to.

**Acceptance Scenarios**:

1. **Given** a commitment with one amount, **When** the owner edits its figure and saves, **Then** the new figure replaces the old one from the same date, and no second entry appears in the history.
2. **Given** a commitment with 900,00 € from January and 945,00 € from June, **When** the owner edits the June amount, **Then** January to May still show 900,00 €.
3. **Given** the same commitment, **When** the owner edits the January amount, **Then** January to May show the new figure and the June amount is unchanged.
4. **Given** an amount that applies from a past month, **When** the owner wants to edit it, **Then** they can, exactly like a current one.
5. **Given** the owner starts to edit an amount, **When** they cancel or enter an unreadable amount, **Then** the stored amount stays unchanged.

### Edge Cases

- A rent increase is not an edit: the owner adds a new amount from a date, as today, and earlier months keep their figures (feature 001, User Story 8).

- The field is empty or contains only spaces → refused as missing, not as zero.
- `0` and `0,00` → accepted. Feature 001 permits a zero amount for a paused contract.
- A negative amount, for example `-50` → refused with the hint that the direction (income or expense) decides, not the sign.
- An amount copied from a bank statement, with a euro sign and spaces, for example ` 3.000,00 € ` → accepted.
- A phone whose keyboard offers only a point → typing `12.50` shows `12,50` and is accepted.
- `3.00`, typed by mistake instead of `3000` → shows `3,00` and is read as 3,00 €. The comma in the field shows it before saving, and the amount can be edited afterwards.
- A second comma or point is typed → it is not added to the field.
- `3.000,00` typed key by key → shows `3,00000` and is refused. It must never end up as 3,00 €.
- English notation is pasted, for example `3,000.00` → refused, not guessed.
- Text arrives all at once without being pasted, for example through dictation or automatic filling → is treated like pasted text.
- A very large amount → stored exactly up to the limit, refused above it.
- The owner is offline → unchanged: the app is read-only and says so.

## Requirements *(mandatory)*

### Functional Requirements

**Reading an amount**

- **FR-001**: All places where an amount can be typed MUST follow the same rules and give the same result for the same text.
- **FR-002**: A typed point MUST immediately become a comma. A field MUST accept only one comma. A further typed point or comma MUST NOT be added.
- **FR-003**: The app MUST read amounts as follows and MUST refuse everything else:

  | Form | Examples | Read as | How it can be entered |
  |---|---|---|---|
  | Digits only | `3000` | 3.000,00 € | typed or pasted |
  | Comma followed by one or two digits | `12,5` · `3000,00` | 12,50 € · 3.000,00 € | typed or pasted |
  | A single point followed by one or two digits | `12.50` | 12,50 € | pasted; when typed, it is a comma already |
  | Points between complete groups of three digits | `3.000` · `1.234.567,89` | 3.000,00 € · 1.234.567,89 € | pasted |
  | Spaces between complete groups of three digits | `3 000,00` | 3.000,00 € | typed or pasted |

- **FR-004**: After a readable amount is pasted, the field MUST show it without thousands separators and with a comma, for example `3000,00`.
- **FR-005**: A euro sign before or after the amount, and spaces around it, MUST be ignored. Non-breaking spaces, as they occur in amounts copied from this app or a bank statement, MUST be treated like normal spaces.
- **FR-006**: The app MUST refuse, among others: more than two digits after the comma (`12,345`, `3,000`), a comma without digits before or after it (`,50`, `3,`), and, when pasted, incomplete groups (`1.23.456`, `12.3456`), a group that starts with zero (`0.500`) and mixed notations (`3,000.00`). It MUST also refuse letters or other characters (`12abc`, `1e5`), and negative amounts.
- **FR-007**: The app MUST NOT round an entered amount, cut off part of it, or replace unreadable text with a figure. Digits after the second decimal place MUST stay visible in the field and lead to a refusal. They MUST NOT be dropped silently.
- **FR-008**: Amounts from 0,00 € to 999.999.999,99 € MUST be stored exactly to the cent. Larger amounts MUST be refused.

**Feedback**

- **FR-009**: When an amount is refused, the app MUST store nothing, keep the typed text and all other entries in the form, and show a message at the field.
- **FR-010**: The message MUST name the reason in German and give a valid example. There MUST be separate messages for a missing amount, a negative amount, an amount that is too large, more than two digits after the comma, and an otherwise unreadable amount. The message about too many digits MUST say that thousands are typed without a separator.
- **FR-011**: The message MUST be available to assistive technology and connected to its field, and MUST NOT rely on colour alone.

**Editing**

- **FR-012**: The owner MUST be able to edit the figure of every stored amount of a commitment by hand, including the only one and amounts that apply from a past month.
- **FR-013**: Editing MUST keep the date from which the amount applies and MUST NOT create a further entry.
- **FR-014**: Editing an amount MUST NOT change any other stored amount. The app MUST NOT change stored amounts by itself.
- **FR-015**: While an amount is edited, the app MUST show from which date it applies, so that the owner knows which months they are changing.
- **FR-016**: The amount of a single month MUST be replaceable by entering a new one for the same month, as today.

**Proof**

- **FR-017**: For each defect in the background table, a test that fails with today's behaviour MUST exist before the fix is written (Article III).
- **FR-018**: At least one end-to-end test per form MUST check the stored amount, not only that the entry exists.

### Key Entities

- **Amount of a commitment**: a figure in whole cents with a currency, valid from a date. A commitment has at least one.
- **Override**: a figure that replaces the amount for a single month.
- **Typed text**: what the owner enters. It is read once, is never stored, and is not itself an amount.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the examples in FR-002 to FR-006 give the stated result in all three forms and when editing an amount.
- **SC-002**: 0 entries are stored with a figure that differs from what the field shows when saving.
- **SC-003**: The figure of every amount the app shows, without its plus or minus sign, can be copied, pasted into an amount field, and gives the same amount. Typed without thousands separators, it gives the same amount too. This is checked for at least 1.000 different amounts across the permitted range.
- **SC-004**: A commitment with a single wrong amount can be put right in under 30 seconds without deleting it.
- **SC-005**: No serious or critical accessibility violation is added on the changed screens.

## Assumptions

**Consequences of the decisions made in the clarify step**

- Typing follows Finanzfluss Copilot as the owner described it on 2026-12-17. How that app treats digits after the second decimal place was not checked. This app refuses them (FR-007), because dropping them would turn `3.000,00` into 3,00 € again.
- Pasted text is still read in German notation, because amounts on payslips and bank statements contain thousands separators.

**Other assumptions**

- The app has one language (German) and one currency for entry (euro).
- The app is not in production. Amounts stored before this feature are test data and may be wrong. Nothing searches for them or repairs them. They must be discarded or checked before the app goes into production.
- The workaround until this feature is released is to type amounts without a separator: `3000,00`.

**Out of scope**

- The appearance of the forms beyond the messages and the editing of amounts. New styles belong to feature 004.
- The phone layout, and the repair of the failing checks on `main`. Both get their own specification. One exception, approved by the owner on 2026-12-17: the rows of the amount history may wrap, because otherwise the edit button cannot be seen on a phone (FR-012).
- A preview of the understood amount while typing, and formatting the field with thousands separators.
- Editing the date from which an amount applies.
- Importing amounts from files, and further currencies.

**Dependencies**

- `main` is red for reasons that have nothing to do with this feature. Until they are fixed, its pull request will show a red overall result. Its own tests must pass, and no check that passed before may fail.
- The change concerns money. The constitution requires a person to review the pull request, and that review cannot be replaced by passing tests.
