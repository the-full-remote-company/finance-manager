# Data Model: Store Typed Amounts Exactly as Meant

No table, column, policy or migration changes. This file states which existing data the
feature touches and which rules apply to it.

## Amount of a commitment (`commitment_amounts`)

| Field | Rule | Change |
|---|---|---|
| `amount_minor` | Whole cents, `bigint`, not negative (database check) | Input above 99.999.999.999 cents is refused by the server |
| `currency` | ISO 4217 code; the forms always send `EUR` | None |
| `effective_from` | Date; one amount per commitment and calendar month | Stays the same when an amount is edited |
| `workspace_id` | Row-level security | None |

**Editing** changes `amount_minor` of exactly one row. It never adds or removes a row.

**Months covered**: an amount applies from the month of `effective_from` until the month
before the next amount. Editing it therefore changes the figures of exactly these months.
Months with an override keep the override.

## Override (`amount_overrides`)

Same rule for `amount_minor`. Setting an override for a month that already has one replaces
it, as today.

## Amount text (not stored)

What is in the field. It exists only in the browser.

| State | Meaning |
|---|---|
| Readable | Leads to exactly one amount in cents |
| Refused | Has exactly one reason: `missing`, `negative`, `tooLarge`, `tooManyDecimals` or `unreadable` |

The rules are in [contracts/amount-text.md](./contracts/amount-text.md).
