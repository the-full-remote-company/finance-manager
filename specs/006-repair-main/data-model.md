# Data Model: Repair `main`

Nothing in the database changes. No migration, no new field, no changed calculation (FR-008).

## Figures of a month (only in the browser)

| Field | Meaning |
|---|---|
| Key | Selected month, plus the view (`cash` or `smoothed`) on the dashboard and in the plan |
| State | `ready` with figures, or `unavailable` |

A key without an entry means "loading".

| Event | Before | After |
|---|---|---|
| Answer arrives, for a selected month or one loaded in advance | any | `ready` |
| Selected month fails | no entry | `unavailable` |
| Selected month fails | `ready` | `ready`, unchanged |
| Month loaded in advance fails | any | unchanged |
| A month is selected that is `unavailable` | `unavailable` | no entry, a new request starts |

**Rules**

- The page only reads the entry of the current selection.
- The entries live as long as the page is open, as today.
- `ready` with no amounts is a month without amounts. It must never look like `unavailable`.

## Existing fields that become visible

| Field | Shown |
|---|---|
| Notice deadline (date, optional) | Commitment list, German notation, such as 27.12.2026 or 1.1.2027, like everywhere in the app |
| Description (up to 2,000 characters, optional) | Commitment list, complete |
| Direction (income or expense) | Amount history and single-month amounts |
| Remaining amount (can be negative) | Card on the dashboard and in the plan, with its sign |
