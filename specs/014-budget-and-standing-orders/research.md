# Research: Budget, transfers between own accounts and standing orders

Checked on 2027-01-02 against `main` (6bfbc9d). Trials ran on PostgreSQL 16 with made-up data; the app
uses version 17.

## R1. How contributions are calculated without changing by a cent

**Decision**: Add the exact monthly amounts as whole twelfths of a cent (amount × 12 ÷ months of the
period, always a whole number), and round the sum up to the cent once.

**Rationale**: The amounts that "Geglättet" shows cannot be used. Tried with 200 made-up households of
12 constant costs each, over 24 month changes: with the shown amounts, a contribution changed in
3,652 of 4,800 cases although no cost had changed. With exact amounts, it changed in none. The parts
always added up, and the contributions were never too low and less than one cent too high.

**Alternatives considered**: Round every cost up (up to one cent too much per cost). Round to whole
euros (the owner did not ask for it).

**Consequence**: The sum of contributions can differ by a few cents from the amounts shown in
"Geglättet".

## R2. How the amount is divided

**Decision**: By whole weights: the percentages, or 1 for each person with equal parts. Every person
gets the amount rounded down. The remaining cents go to the largest remainders, then in the order of
the people.

**Rationale**: The parts add up exactly, and the same input always gives the same result. Equal parts
are stored as such, so a third needs no percentage.

## R3. How changes are found

**Decision**: Calculate the standing orders of the month and of the month before, and compare them by a
fixed key: the entry, the Umbuchung, or the pair of shared account and paying account.

**Rationale**: One calculation, no stored state, and the two lists cannot contradict each other. If a
contribution comes from another account from a month on, it is a different standing order: delete one,
set up the other.

**Alternatives considered**: Store what was set up at the bank. It is out of scope (see the spec).

## R4. One rule for the amount of a period

**Decision**: Move the part of `aggregate.ts` that finds the amount of a period into a function of its
own, and use it for contributions too.

**Rationale**: It contains the rules for changed amounts, single months and leftovers (feature 011).
A second version would drift apart. The existing tests must pass unchanged.

## R5. "Altersvorsorge" in the database

**Decision**: A new column `is_pension`, used together with the stored kind `reserve`. The API knows
three kinds: `expense`, `reserve`, `pension`.

**Rationale**: FR-027. The previous version refuses a list with a kind it does not know, so its page
"Verpflichtungen" would stay empty. This way, it shows such an entry as "Rücklage" with correct totals.

**Alternatives considered**: A third value of the type `commitment_kind`. It is cleaner, but breaks the
previous version. It can follow when unused columns are removed.

## R6. Migration of existing entries

**Decision**: One statement in the migration of pull request 6. It sets the payment method, adds the
note to the description and empties the target account. It starts with `SET LOCAL row_security = off`.

**Rationale**: Tried: a role without the right to bypass row level security changes 0 rows and reports
success. With the setting, it stops with an error, and the previous version stays online. The target
account is emptied because it would otherwise prevent the account from being deleted, with no visible
reason.

**Note**: Descriptions may have 2,000 characters. The note can make one longer. Saving it again would be
refused, so the API allows 2,200 from now on.

## R7. Deleting a household

**Decision**: References to accounts and people are `RESTRICT`, as today.

**Rationale**: Tried with the new tables filled: deleting the workspace removes all rows.

## R8. Names

**Decision**: Only texts change. Code, tables and addresses keep `commitments` and `transfers`.

**Rationale**: Renaming them would make every pull request larger without a benefit for users, and
renaming a column breaks FR-027. An Umbuchung is a `transfer`, which fits. Comments explain the two
names where they start.

## R9. Reading offline

**Decision**: The service worker also keeps the answers of `standingOrders.*`, by the same rules as
`dashboard.*`. Its storage gets a new name, and the old one is deleted.

**Rationale**: Today only `dashboard.*` can be read offline, not "Überweisungen". The new name is
needed because a stored answer of the previous version lacks "Altersvorsorge", and the new page would
fail on it. To be checked again after feature 013, which also changes what the browser stores.

## R10. Required payment method

**Decision**: Required when an entry is created, not when an existing one is edited.

**Rationale**: FR-007 and FR-021. Otherwise, correcting a typing error in an old entry would force a
choice that the user may have to look up first.
