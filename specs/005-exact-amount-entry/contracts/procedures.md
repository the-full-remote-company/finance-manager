# Contract: Affected Procedures

The wire format does not change. Amounts are still sent as a text of whole cents with a
currency (`{ minor: "300000", currency: "EUR" }`), as defined in feature 001.

## Upper limit

`commitments.create`, `amounts.add`, `amounts.update` and `overrides.set` refuse an amount
above 99999999999 cents with `VALIDATION_FAILED`. The limit applies to input only. Responses,
for example monthly totals, may be higher.

## `amounts.update`

Exists since feature 001 and is used by a screen for the first time.

| Case | Result |
|---|---|
| Only `amount` is sent | The figure changes; date and all other entries stay |
| It is the commitment's only amount | Allowed |
| The amount applies from a past month | Allowed |
| The amount belongs to another workspace | `NOT_FOUND`, nothing changes |
| The amount is negative or above the limit | `VALIDATION_FAILED`, nothing changes |

## Errors shown by the detail page

| Error | Message |
|---|---|
| `OFFLINE_READ_ONLY` | The existing message that the action needs a connection, in all three amount forms of this page |
| Anything else | The existing messages |
