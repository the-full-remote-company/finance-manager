# Error Contract

**Feature**: `012-hosting`

All errors of features [001](../../001-recurring-budget-planner/contracts/errors.md) and
[002](../../002-email-verification/contracts/errors.md) remain valid. This feature adds one.

## `REGISTRATION_CLOSED`

Returned by `auth.register`, with status 403 (`FORBIDDEN`), while registration is closed (FR-006, FR-007).

- It takes no details.
- It comes before everything else: the input is not checked, the limit for attempts is not counted, the
  database is not read. So the answer is the same for a known, an unknown and an invalid address.

**Client handling**: The registration page shows no form while registration is closed. If the page was
still open in the browser, the form shows "Zurzeit können keine neuen Konten erstellt werden."
