# Contract: Contributions, Standing Orders and Changes

All functions are in `packages/core`, get plain data and return plain data. Amounts are `bigint` cents.

## Exact monthly amount

For an active entry that is not one-off: amount of its period × 12 ÷ months of the period, in twelfths
of a cent. The amount of the period follows the rules of "Geglättet" (feature 001, FR-022 and FR-028a;
feature 011).

## Contributions to one shared account in one month

1. Plan: the latest one that is valid in this month. Without one, no contributions, and the result says so.
2. Amount to be shared = expenses that everyone bears + Umbuchungen from the account − income − Umbuchungen to it. Below zero counts as zero. Rounded up to the cent.
3. Divided by the parts (research, R2).
4. Personal costs are added up for each person, rounded up to the cent, and added to that person's part. Income never reduces them.
5. A contribution of zero is not a standing order.

One-off expenses and one-off Umbuchungen from the account are not in step 2. In their due month, they
give a separate one-off amount for each person, divided in the same way. One-off income and one-off
Umbuchungen to the account reduce nothing.

| Example, shares 60 % and 40 % | Alex | Kim |
|---|---|---|
| Costs 1.200 + 60 + 90 + 40 monthly, 55,08 quarterly, 120 yearly = 1.418,36 | 851,02 | 567,34 |
| The same, and 12,00 that only Alex bears | 863,02 | 567,34 |
| The same, and an Umbuchung of 100,00 to the account | 803,02 | 527,34 |
| Only 12,00 that Alex bears, and income of 500,00 on the account | 12,00 | none |

## Standing orders of one month

| Source | In the list if | Amount |
|---|---|---|
| Budget entry | expense, active, payment method `standing_order` | the amount in force; the amount of a single month counts if the entry is due in it |
| Umbuchung | active, not one-off | the amount in force |
| Contribution | not zero | calculated, monthly |

An order with the amount 0 is not in the list, so a paused contract appears as "Löschen" and later as
"Einrichten". Every order has its rhythm and its next due month from the chosen month on, or none if
the contract ends before.

One-off Umbuchungen and one-off contributions are in a list of their own, "Einmalig überweisen".

## Changes

Orders of the month compared with the month before, by key:

| Key | Budget entry: its id. Umbuchung: its id. Contribution: shared account and paying account |
|---|---|
| Only in this month | "Einrichten" |
| In both, different amount | "Betrag anpassen", with the previous amount |
| Only in the month before | "Löschen" |

One-off amounts are not changes. "Nichts zu tun" appears only if there are no changes and no one-off
amounts. With missing payment methods, missing shares or uncovered personal costs, the notes about them
stay visible beside it.

## Averages per account

From the exact monthly amounts, each rounded up to the cent: all expenses on the account, the part paid
by direct debit, and the sum of Umbuchungen and contributions that leave it. For a shared account also
what the contributions cover, with each person's contribution.

## Order

People as in the settings, then shared accounts, then unassigned ones. Accounts as in the settings,
then by name and id. Contributions first, then by amount, name and id. Changes: set up, adjust, delete,
and within each the order of the list below.
