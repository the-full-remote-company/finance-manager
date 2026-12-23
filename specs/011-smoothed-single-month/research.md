# Research: Spread the amount of a single month in the smoothed view

## R1. Which single amounts are loaded

**Decision**: `dashboard.month` loads all single amounts of the workspace, not only those of the
requested month.

**Rationale**: The calculation needs the single amount of the due month, and that is another month
for most requests. The query for the normal amounts already loads all rows. Row level security
limits both queries to the workspace. A single amount is entered by hand, so there are few of them.

**Alternatives considered**: Loading only the last twelve months before the requested one, because
no period is longer. It saves few rows and places a rule about periods in the API layer, which the
constitution forbids (Article VI). Calculating the due month of every commitment before the query
has the same problem.

## R2. Leftover single amounts

**Decision**: `resolveLine` in `packages/core/src/dashboard/aggregate.ts` uses a single amount in the
smoothed view only if the period starts in or after the start month of the commitment.

**Rationale**: The smoothed view looks up the amount at the first month of the period, which is a due
month. There is one exception: if the commitment starts after that month, it looks at the start month
instead, and nothing is due there. This is the only way in which a leftover amount can count. The cash
view already ignores every month that is not due.

**Alternatives considered**: Deleting leftover amounts when the rhythm changes is out of scope and
would lose them if the change is taken back (User Story 2, scenario 3). Filtering them in the API
puts a rule into the wrong layer.

## R3. Where the tests sit

**Decision**: User Story 1 is reproduced in `packages/api/tests/dashboard-month.test.ts`, User Story 2
in `packages/core/tests/dashboard/aggregate.test.ts`.

**Rationale**: For the first error, the calculation is correct as soon as it gets all single
amounts, so a test of `packages/core` alone would pass today and prove nothing (FR-007). The second error is in the
calculation itself. A test over the API covers it as well, because both corrections must work together.

## R4. Trial

Both corrections were tried on 2026-12-23 on commit `7a31153f`, with a separate database, and taken
back. All rows of the table in the specification had the correct amounts, the leftover amount no longer counted, and
the amounts in "Kassenwirksam" stayed the same. The existing tests of the dashboard, the projection, the time
rules and the transfers passed unchanged. The remaining tests and the screens were not part of the trial.

## R5. Offline copies

**Decision**: No change to the service worker.

**Rationale**: Every change that is saved online already empties the stored months (ADR 0010).
Months stored before the correction are shown once more and are replaced by the answer that arrives in the background.
Offline they stay until the next connection, as the specification accepts.
