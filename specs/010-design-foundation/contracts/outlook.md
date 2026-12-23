# Contract: `dashboard.outlook`

A read-only query. OpenAPI: `GET /dashboard/outlook`, tag `dashboard`, generated.

**Input**: `{ presentation: "cash" | "smoothed" }`

**Output**

```text
{
  presentation: "cash" | "smoothed",
  currency: string,
  months: [                         // exactly 12, ascending, the current month first
    { month: "YYYY-MM",
      income:        { minor: string, currency: string },
      combinedTotal: { minor: string, currency: string },
      remaining:     { minor: string, currency: string } }
  ],
  highestMonth: "YYYY-MM" | null,
  retrievedAt: string               // ISO 8601
}
```

**Errors**: those of every protected query. None of its own.

**Rules**

1. Only for a signed-in user, only with the data of the own workspace.
2. For every month and both views, the three amounts equal those of `dashboard.month`.
3. The server decides the current month, by the same function as `dashboard.horizon`.
4. All single-month amounts of the workspace are loaded, without a limit to certain months (research R4).
5. At most three database queries, independent of the number of months.

**Tests**

| Where | What |
|---|---|
| `packages/core` | Twelve months across a change of year; all rhythms; start and end inside the period; `highestMonth` with one, several and only equal amounts; income of zero; no commitments |
| `packages/api` | Rule 2 for 12 months and 2 views, with a change of amount and a single-month amount of a quarterly commitment, also one whose due month lies before the twelve months; rule 1 with two workspaces and without a session |
| Playwright | Readable offline after one visit; new amounts after a commitment was changed |
