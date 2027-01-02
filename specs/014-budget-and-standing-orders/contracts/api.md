# Contract: API

All procedures need a signed-in user and see only that user's household. The OpenAPI document is
generated.

## New

| Procedure | Purpose | Refused with |
|---|---|---|
| `people.list`, `create`, `rename`, `delete` | people of the household | `NAME_TAKEN`, `STILL_REFERENCED` |
| `shares.list` | all plans of a shared account | `NOT_FOUND` |
| `shares.set` | creates or replaces the plan of a month | `ACCOUNT_NOT_SHARED`, `SHARES_INCOMPLETE`, `OWNER_MISMATCH` |
| `shares.remove` | removes a plan | `NOT_FOUND` |
| `standingOrders.month` | everything the page shows for one month | `MONTH_OUT_OF_HORIZON` |
| `transfers.list`, `get`, `create`, `update`, `delete` | Umbuchungen | `TRANSFER_EQUALS_SOURCE`, `ANCHOR_REQUIRED`, `END_BEFORE_START` |
| `transfers.addAmount`, `updateAmount`, `removeAmount` | their amounts over time | as for `amounts.*` |

`standingOrders.month` returns the month, the changes, the one-off amounts, the groups with accounts,
orders and averages, the calculation of each shared account, the number of entries without a payment
method, accounts without an owner, shared accounts without shares, uncovered personal costs, and the
time of retrieval.

## Changed

| Procedure | Change |
|---|---|
| `accounts.list`, `create`, `rename` | owner: a person, shared, or none. `create` requires a person or shared. `rename` may change it; refused with `OWNER_IN_USE` (data model) |
| `accounts.delete`, `referenceCount` | count budget entries, Umbuchungen and shares |
| `commitments.*` | kind `pension`; `paymentMethod`, `borneByPersonId`; no `transferAccountId` and `sharePercent`. `create` refuses a recurring expense without a payment method with `PAYMENT_METHOD_REQUIRED`, and a wrong bearer with `BEARER_NOT_ALLOWED` |
| `dashboard.month` | adds `pensionTotal`, `pensionCategories`, and the account name for these lines |
| `dashboard.outlook` | adds the sum of "Altersvorsorge" over the twelve months, in the chosen view |
| `dataRights.export` | new tables and columns, `schemaVersion` 2 |

## Removed

`transfers.month`, in the pull request that replaces the page. Only this app uses it.

## New error codes

`ACCOUNT_NOT_SHARED`, `SHARES_INCOMPLETE`, `OWNER_MISMATCH`, `OWNER_IN_USE`, `PAYMENT_METHOD_REQUIRED`,
`BEARER_NOT_ALLOWED`. As with all others, their details contain no names and no amounts.
