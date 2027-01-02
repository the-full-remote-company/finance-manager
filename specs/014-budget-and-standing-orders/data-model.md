# Data Model: Budget, transfers between own accounts and standing orders

Every new table has `id`, `workspace_id` (deleted with the household), `created_at`, forced row level
security with `USING` and `WITH CHECK`, rights for the role `app`, and an index on the workspace.
References contain the workspace.

## New tables

### `people`

| Column | Type | Rule |
|---|---|---|
| `name` | text | 1 to 120 characters, unique in the household |
| `sort_order` | integer | new people last |
| `updated_at` | timestamp | |

### `transfers` (Umbuchungen)

| Column | Type | Rule |
|---|---|---|
| `name` | text | 1 to 200 characters |
| `from_account_id`, `to_account_id` | account, `RESTRICT` | must differ |
| `rhythm`, `anchor_month`, `start_date`, `end_date` | as in `commitments` | same rules |
| `start_month`, `end_month` | calculated by the database | as in `commitments` |
| `updated_at` | timestamp | |

### `transfer_amounts`

Like `commitment_amounts`: `transfer_id` (deleted with it), `effective_from`, `effective_month`,
`amount_minor` (not negative), `currency`. One amount per month. There are no amounts for a single month.

### `share_plans`

The shares of one shared account from a month on.

| Column | Type | Rule |
|---|---|---|
| `account_id` | account, `RESTRICT` | a shared one |
| `effective_month` | integer | one plan per account and month |

### `share_parts`

| Column | Type | Rule |
|---|---|---|
| `share_plan_id` | plan, deleted with it | |
| `person_id` | person, `RESTRICT` | once per plan |
| `from_account_id` | account, `RESTRICT` | belongs to that person |
| `percent` | smallint, 0 to 100, or empty | empty in all parts of a plan means equal parts |

Either all parts have a percentage and they add up to 100, or none has one. A part can be 0 %, for a
person who only pays personal costs. These rules concern several rows, so `packages/core` checks them,
not the database.

## New columns

| Table | Column | Rule |
|---|---|---|
| `accounts` | `person_id`, person, `RESTRICT` | empty for shared and unassigned accounts |
| `accounts` | `is_shared`, default false | never together with `person_id` |
| `commitments` | `is_pension`, default false | counts only with direction expense and kind `reserve` (R5) |
| `commitments` | `payment_method`: `standing_order`, `direct_debit` or empty | empty for income and one-off entries; otherwise empty means "not chosen yet" |
| `commitments` | `borne_by_person_id`, person, `RESTRICT` | empty means everyone; only for an expense on a shared account |

`transfer_account_id` and `share_percent` stay in the database, unused, until a later release.

## Rules when something changes

| Change | Result |
|---|---|
| A budget entry moves from a shared account to a personal one, or becomes an income | `borne_by_person_id` is emptied |
| A budget entry becomes one-off or an income | `payment_method` is emptied |
| A shared account gets an owner while it has shares or personal costs | refused, with the reason |
| An account gets another owner while it is named in a share | refused, with the reason |
| The bearer of a personal cost has no part in the plan of a month | the cost is not divided among others; the page names it and asks for the shares |

## Conversion of existing entries

| Before | After |
|---|---|
| Any account | neither owner nor shared |
| Entry without target account | unchanged, payment method empty |
| Entry with target account | payment method `standing_order` (empty for income and one-off); description gets a new last line "Bisheriges Zielkonto: Name", with ", Anteil 60 %" if it was not 100 %; target account emptied |

## Export and deletion

The export contains all new tables and columns and no longer the two unused ones. Its
`schemaVersion` becomes 2. Deleting the household deletes everything (R7).
