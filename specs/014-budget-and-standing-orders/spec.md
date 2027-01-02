# Feature Specification: Budget, transfers between own accounts and standing orders

**Feature Branch**: `claude/project-thread-kgsp61`

**Created**: 2027-01-02

**Status**: Approved on 2027-01-02

**Input**: Request of the owner, 2027-01-02, in short: each account belongs to one person or is shared.
"Verpflichtungen" becomes "Budget". Transfers between own accounts are entered by hand as
"Umbuchungen". A new area "Daueraufträge" shows which standing orders to set up and what changes from
one month to the next, including the calculated contributions to shared accounts. Savings stay in the
budget as "Rücklage", and "Altersvorsorge" becomes a further kind with its own total.

All names and amounts in this document and its images are made up.

## Clarifications

### Session 2027-01-02

- Q: Does the budget show account balances? → A: No.
- Q: Are savings a transfer? → A: No. They stay in the budget as an expense of the kind "Rücklage".
- Q: How is income handled that arrives on one account and is passed on the next month? → A: The income belongs to the account where it arrives. Passing it on is a separate "Umbuchung".
- Q: Are internal transfers enough for the transfers area? → A: No. It lists all standing orders: external ones, Umbuchungen and contributions.
- Q: Which amounts do the contributions use? → A: The smoothed monthly amounts.
- Q: What about a personal cost that is paid from the shared account and must not be divided? → A: The budget entry says who bears it. That person's contribution contains it in full (FR-032).
- Q: Are direct debits listed? → A: No. Each budget entry gets a payment method, and direct debits stay out of the list.

## Background

What the code does today, checked on 2027-01-02:

| Question | Answer |
|---|---|
| How does a commitment with a target account count? | Once and in full, as an expense or a reserve. The overview and the monthly plan ignore the target account. Only the page "Überweisungen" uses it. |
| What does "Anteil" do? | It reduces only the amount on "Überweisungen", not the expense. The app has no field for it, so every entry made in the app has 100 %. Another value is only possible through the API. |
| Which amounts does "Überweisungen" show? | The amounts due in that month. A yearly bill appears once, in full. |
| Can the smoothed amounts be used as they are? | No. 100 € a quarter is smoothed to 33,34 €, 33,33 € and 33,33 €. A standing order would have to be changed by one cent again and again (FR-022). |

So a target account never counted costs twice, but it does not say who pays for a shared account.

## User Scenarios & Testing *(mandatory)*

The examples use two people, Alex and Kim. Each has a "Girokonto", and they share a "Haushaltskonto".

### User Story 1 - See what to change at the bank (Priority: P1)

The user opens "Daueraufträge" and chooses February. At the top are the changes since January: set up,
adjust the amount, or delete. Without changes it says "Nichts zu tun". Below are all standing orders of
that month, grouped by person and account.

**Why this priority**: This is the purpose of the feature. Everything else provides its data.

**Independent Test**: Enter standing orders that start, change and end in February. Compare January,
February and March with the expected lists.

**Acceptance Scenarios**:

1. **Given** a monthly standing order that starts in February, **When** the user opens February, **Then** it is listed under the changes as "Einrichten" and in March only in the list below.
2. **Given** a rent of 1.150 € that rises to 1.200 € in February, **When** the user opens February, **Then** it says "Betrag anpassen", 1.200,00 €, previously 1.150,00 €.
3. **Given** a contract that ends on 31 January, **When** the user opens February, **Then** it says "Löschen", and the list below no longer contains it.
4. **Given** a month in which nothing changes, **When** the user opens it, **Then** it says "Nichts zu tun".
5. **Given** a quarterly standing order that is next due in April, **When** the user opens February, **Then** it is listed with its full amount, its rhythm and "nächste Ausführung April 2027", and not as a change.
6. **Given** a budget entry paid by direct debit, **When** the user opens the page, **Then** it is not listed. It counts in the totals of its account.
7. **Given** an account, **When** the user looks at its card, **Then** it shows the monthly average that goes to external recipients, how much of it by direct debit, and the average that goes to own accounts.

Images: [computer](./preview/computer-standing-orders.png), [phone](./preview/phone-standing-orders.png)
and [a month without changes](./preview/computer-nothing-to-do.png).

---

### User Story 2 - Know who pays how much into a shared account (Priority: P1)

The costs of the shared "Haushaltskonto" stay on that account. The app calculates what each person
transfers to it every month.

**Why this priority**: The costs of a shared account are paid by several people. The app cannot show
that today.

**Independent Test**: Enter monthly, quarterly and yearly costs on a shared account. Compare each
contribution with a calculation by hand, with equal and with unequal shares.

**Acceptance Scenarios**:

1. **Given** smoothed costs of 1.418,36 € and shares of 60 % and 40 %, **When** the user opens "Daueraufträge", **Then** Alex pays 851,02 € and Kim 567,34 €, together exactly 1.418,36 €.
2. **Given** a new shared account with two people, **When** the user opens its shares, **Then** equal parts are suggested.
3. **Given** shares of 60 % and 30 %, **When** the user saves them, **Then** the app refuses and says that they must add up to 100 %.
4. **Given** new shares that are valid from April, **When** the user opens April, **Then** both contributions are listed as "Betrag anpassen", and March is unchanged.
5. **Given** a quarterly bill of 100 €, **When** the user compares all months, **Then** the contributions stay the same and never change by a cent.
6. **Given** a cost that one person pays from their own account, **When** contributions are calculated, **Then** it is not part of them.
7. **Given** the calculated contribution, **When** the user opens "So werden die Beiträge berechnet", **Then** every amount it consists of is listed, the shared and the personal costs separately.
8. **Given** the same costs and a music subscription of 12 € on the "Haushaltskonto" that only Alex bears, **When** the user opens "Daueraufträge", **Then** Alex pays 863,02 € in one standing order and Kim still pays 567,34 €.

Images: [shares](./preview/computer-shares.png) and
[a cost that one person bears](./preview/computer-own-cost.png). The calculation is at the end of the
[standing orders](./preview/computer-standing-orders.png).

---

### User Story 3 - Say who owns an account (Priority: P1)

On the page "Konten", the user enters the people of the household by name. Each account belongs to one
of them or is shared.

**Why this priority**: The grouping and the contributions depend on it.

**Independent Test**: Create two people, give each an account and create a shared one. All three
appear in the right group.

**Acceptance Scenarios**:

1. **Given** the people Alex and Kim, **When** the user creates an account, **Then** they choose Alex, Kim or "Gemeinschaftskonto".
2. **Given** an account from before this feature, **When** the user opens "Daueraufträge", **Then** the account is in the group "Ohne Zuordnung", with a link to assign it.
3. **Given** a person who owns an account, **When** the user deletes that person, **Then** the app refuses and says why.

Image: [accounts and people](./preview/computer-accounts.png).

---

### User Story 4 - Move money between own accounts (Priority: P2)

A side income arrives on Kim's second account and is passed on to the main account every month. The
user enters this as an "Umbuchung".

**Why this priority**: Without it, a standing order is missing from the list. The contributions work
without it.

**Independent Test**: Enter an Umbuchung. It is listed under "Daueraufträge", and no amount on the
overview or in the monthly plan changes.

**Acceptance Scenarios**:

1. **Given** an income of 250 € on one account and an Umbuchung of 250 € to another, **When** the user opens the overview, **Then** the income is 250 € and no expense was added.
2. **Given** an Umbuchung with the same account twice, **When** the user saves it, **Then** the app refuses and says why.
3. **Given** an Umbuchung whose amount changes in April, **When** the user opens April, **Then** it is listed as "Betrag anpassen".
4. **Given** an Umbuchung of 100 € a month to a shared account, **When** contributions are calculated, **Then** the amount to be shared is 100 € lower.

Image: [new Umbuchung](./preview/computer-transfer.png).

---

### User Story 5 - See what goes into the pension (Priority: P2)

The user gives a budget entry the kind "Altersvorsorge". The overview shows the total of all these
entries.

**Why this priority**: It is useful by itself, but no other part depends on it.

**Independent Test**: Enter two entries of this kind in different categories and compare the total.

**Acceptance Scenarios**:

1. **Given** entries of 150 € and 100 €, **When** the user opens the overview, **Then** it shows "Altersvorsorge" with 250,00 € for the month, both entries, and 3.000,00 € for the next twelve months.
2. **Given** the same entries, **When** the user looks at "Ausgaben" and "Rücklagen", **Then** neither contains them, and "Verfügbar" is reduced by them exactly once.
3. **Given** no entry of this kind, **When** the user opens the overview, **Then** it looks as it does today.

Images: [computer](./preview/computer-overview.png), [phone](./preview/phone-overview.png). They leave
out the card "Die nächsten zwölf Monate", which stays.

---

### User Story 6 - Existing entries keep their amounts (Priority: P1)

The user has already entered data. After the update, every entry is still there, and all totals are the
same.

**Why this priority**: Real data may be in the app before this feature is released.

**Independent Test**: Fill a test database with entries of every kind, with and without a target
account. Compare all amounts of all months before and after the change.

**Acceptance Scenarios**:

1. **Given** an entry without a target account, **When** the update is installed, **Then** only its payment method is open.
2. **Given** an entry with a target account, **When** the update is installed, **Then** its account, kind and amounts are unchanged, its payment method is "Dauerauftrag", and its description ends with "Bisheriges Zielkonto: Haushaltskonto".
3. **Given** eight entries without a payment method, **When** the user opens "Daueraufträge", **Then** it says that eight entries are missing and links to them.

---

### User Story 7 - The new names (Priority: P3)

"Verpflichtungen" is called "Budget" everywhere, and one row is a "Budgeteintrag". "Überweisungen" is
replaced by "Daueraufträge".

**Why this priority**: It changes no function.

**Independent Test**: Search all pages and messages for the old names.

**Acceptance Scenarios**:

1. **Given** any page, message or error, **When** the user reads it, **Then** the words "Verpflichtung" and "Zielkonto" do not appear, except in the description from User Story 6.
2. **Given** a saved link to an existing page, **When** the user opens it, **Then** it still works.

Image: [new budget entry](./preview/computer-budget-entry.png).

### Edge Cases

- **A single month has a different amount**: the standing order is listed as "Betrag anpassen" in that month and again in the next one.
- **A one-off cost on a shared account**: it does not change the standing order. It appears in its month as "Einmalig überweisen", divided by the same shares. A one-off Umbuchung appears in the same way.
- **A one-off external expense**: it has no payment method and is not listed.
- **Income or Umbuchungen cover all costs of a shared account**: nobody has to contribute, and the contribution is not listed.
- **A shared account without shares**: the card shows the amount needed and asks for the shares. Nothing is guessed.
- **A personal cost on a shared account**: it stays an expense of the shared account and counts once. Only the contribution of the person who bears it rises. That contribution comes from the account named in the shares.
- **A one-off personal cost on a shared account**: only the person who bears it sees it as "Einmalig überweisen".
- **A person has several accounts**: the user chooses from which one the contribution is paid.
- **A contribution is also entered as an Umbuchung**: the calculated contributions get smaller by that amount, so nothing is paid twice.
- **An entry is deleted, or its account, its payment method or who bears it is edited**: these edits have no date. The app shows all months as if it had always been so and lists no change. A contract that ends needs an end date.
- **The first month that can be viewed**: its changes are compared with the month before, although that month cannot be opened.
- **The device is offline**: months that were opened before stay readable. Nothing can be changed.

## Requirements *(mandatory)*

### Functional Requirements

**Accounts and people**

- **FR-001**: Users MUST be able to add, rename and delete people. Only a name is stored. A person is not a login.
- **FR-002**: Every new account MUST belong to one person or be shared. Existing accounts stay without an assignment until the user chooses one.
- **FR-003**: A person who owns an account or has a share MUST NOT be deletable. An account used by a budget entry, an Umbuchung or a share MUST NOT be deletable. The message MUST say why.

**Budget**

- **FR-004**: The names from User Story 7 MUST be used on every page and in every message. Addresses of existing pages MUST keep working.
- **FR-005**: An expense MUST have one of the kinds "Ausgabe", "Rücklage" or "Altersvorsorge".
- **FR-006**: "Altersvorsorge" MUST have its own total in the summary, the monthly plan and a card on the overview. It MUST NOT be part of the totals of expenses or reserves. It MUST reduce "Verfügbar" and count in "Die nächsten zwölf Monate".
- **FR-007**: A new expense that is not one-off MUST have a payment method: "Dauerauftrag" or "Lastschrift oder Karte". The user chooses it, and no value is preselected.
- **FR-008**: A budget entry MUST NOT have a target account or a share any more.

**Umbuchungen**

- **FR-009**: Users MUST be able to add, edit and delete an Umbuchung: name, two different accounts, amount, rhythm, due month, start and optional end. The rhythms are those of the budget.
- **FR-010**: The amount of an Umbuchung MUST be changeable from a date on, and earlier months MUST keep the old amount.
- **FR-011**: Umbuchungen and contributions MUST NOT change any amount on the overview or in the monthly plan.

**Contributions**

- **FR-012**: A shared account MUST have shares in whole percent that add up to 100 %. Each share MUST name a person and one of that person's accounts. Equal parts are suggested. Three equal parts that no whole percent can express MUST be possible.
- **FR-013**: Shares MUST be valid from a month on. Earlier months MUST keep the earlier shares.
- **FR-014**: The amount to be shared MUST be: smoothed expenses of every kind on the account that everyone bears, plus Umbuchungen from it, minus income on it, minus Umbuchungen to it. It MUST NOT be lower than zero.
- **FR-015**: The contributions of all people MUST add up exactly to this amount plus all personal costs (FR-032), to the cent.
- **FR-016**: One-off entries MUST be left out of this amount and be listed separately, as described under "Edge Cases".
- **FR-017**: The page MUST show which amounts a contribution consists of.

- **FR-032**: An expense on a shared account MUST say who bears it: everyone by their shares, which is preselected, or one person who has a share. A personal cost MUST be added in full to the contribution of that person and MUST NOT change any other contribution. Each person still has one standing order per shared account.

**Daueraufträge**

- **FR-018**: The page MUST show, for a chosen month, every standing order that exists in it: budget entries with the payment method "Dauerauftrag", Umbuchungen and contributions. Groups are the people, then the shared accounts, then accounts without an assignment.
- **FR-019**: A standing order that is not monthly MUST be listed in every month of its term, with its full amount and its next due month.
- **FR-020**: The changes since the previous month MUST be at the top, as "Einrichten", "Betrag anpassen" with the previous amount, or "Löschen". Without changes it MUST say "Nichts zu tun".
- **FR-021**: The page MUST say how many budget entries have no payment method and link to them. While there are any, it MUST NOT say "Nichts zu tun" without this note.
- **FR-022**: The amount to be shared, and the personal costs of each person, MUST each be rounded up to the cent once, after adding the exact monthly amounts. A contribution MUST NOT change only because of rounding.
- **FR-023**: Each account MUST show the monthly averages from User Story 1, scenario 7.
- **FR-024**: The order of people, accounts and rows MUST be the same every time.

**Existing data**

- **FR-025**: Installing the update MUST NOT change any total on the overview or in the monthly plan.
- **FR-026**: A target account MUST be handled as in User Story 6, scenario 2. A share other than 100 % MUST be added to the description as well. No entry moves to another account by itself.
- **FR-027**: The previous version MUST keep working with the changed database. Columns that are no longer needed are removed in a later release.
- **FR-028**: The export MUST contain people, owners, shares, Umbuchungen and payment methods. Deleting the account MUST delete all of them.

**Quality**

- **FR-029**: No household may see or change people, shares or Umbuchungen of another one. A test for each new table MUST prove it (constitution, Article I).
- **FR-030**: Calculations of contributions and changes MUST be written test-first (Article III).
- **FR-031**: Every kind of change MUST be recognisable without colour, and the new pages MUST be usable with a keyboard and a screen reader (Article IV).

### Key Entities

- **Person**: a name within one household. Owns accounts and has shares.
- **Account**: belongs to one person, is shared, or is not assigned yet.
- **Budget entry**: an income or expense from outside or to outside the household. Called "Verpflichtung" today.
- **Umbuchung**: money between two own accounts. Neither income nor expense.
- **Share**: the part of a shared account's costs that one person pays, from which account and from which month on.
- **Contribution**: calculated, never stored.
- **Standing order**: a view of the three sources above for one month, never stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a test household with every kind of entry, the changes of all viewable months match a list made by hand in 100 % of the cases.
- **SC-002**: The contributions to every shared account differ from the amount to be shared plus the personal costs by 0 cents in every month.
- **SC-003**: With unchanged costs and shares, the contributions stay the same for 24 months.
- **SC-004**: Before and after the update, all totals of existing data are the same in 100 % of the compared months, in both views.
- **SC-005**: The user sees within 10 seconds of opening the page whether something has to be changed at the bank.

## Assumptions

**Proposals, confirmed by the owner's approval on 2027-01-02**

1. **Shares are adjustable** per shared account and start with equal parts.
2. **One row is called "Budgeteintrag".** The second payment method is called "Lastschrift oder Karte", so that card payments have a place too.
3. **Income and Umbuchungen on a shared account reduce the contributions** (FR-014).
4. **One-off costs are paid separately** and do not change the standing order (FR-016).
5. **Existing entries get no guessed payment method** unless they had a target account. The user chooses it once for each.
6. **"Altersvorsorge" is separate from "Rücklagen"** (FR-006).
7. **A cost on a shared account can be borne by one person** (FR-032).
8. **Several small pull requests**, collected in `feature/014-budget-and-standing-orders`: names, Altersvorsorge, people and owners, payment method and Umbuchungen, shares and contributions, the page "Daueraufträge" with the conversion. One last pull request brings them to `main`.

**Known limits**

- **A shared account needs a buffer.** Smoothed contributions spread a yearly bill over the year, but the bill is paid at once. If 1.200 € are due in March and contributions of 100 € a month start in January, 900 € are missing. Contributions also rise only from the due month on if the bill rises. The app knows no balances and cannot warn about this. The page explains it in one sentence.
- **The app does not know what is set up at the bank.** It compares two months of the plan. A change that the user missed in February is no longer listed in March.

**Out of scope**

- Account balances, and the size of the buffer.
- Ticking off standing orders that are done at the bank.
- Bank details of recipients, and any connection to a bank.
- Several logins for one household, and restricting what each person sees.
- Undated edits as changes (see "Edge Cases").
