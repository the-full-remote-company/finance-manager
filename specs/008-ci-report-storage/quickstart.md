# Quickstart: Prove that the reports stay within the free storage

## 1. Trial on GitHub (US1, US2)

Push the trial branch with the temporary workflow (research, R4) and wait for the run.

| Job | Expected |
|---|---|
| Failing test, normal upload | Job red. The report expires 3 days after it was stored. |
| Failing test, rejected upload | Job red because of the test step. The upload step shows its error but does not count as failed. |

```bash
gh api "repos/the-full-remote-company/finance-manager/actions/artifacts?per_page=5" --jq '.artifacts[] | [.name, .created_at, .expires_at] | @tsv'
```

If GitHub refuses the normal upload because the allowance is used up, repeat this job after
2027-01-01.

## 2. No report after a successful run (US1)

The condition `failure()` is unchanged. Confirm it on the next run of CI whose end-to-end job is
green: the upload step is skipped.

## 3. Old reports (US3)

Done on 2026-12-22: 55 deleted, 1 exempt. The command from step 1 lists what is stored.

## 4. Local gates

```bash
pnpm verify
```

Use a separate test database, never `finance`. End-to-end failures are compared with
[docs/known-e2e-failures.md](../../docs/known-e2e-failures.md).

## 5. In February

Check on the billing page of the organisation that January stayed below the allowance (SC-005).
