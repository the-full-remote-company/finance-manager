# Quickstart: Prove That Amounts Are Stored as Meant

## Prerequisites

- Docker is running, dependencies are installed, `.env.local` exists (see `README.md`).

```bash
docker compose up -d --wait
pnpm db:migrate
```

`pnpm test:integration`, `pnpm test:isolation` and `pnpm db:reset` empty the database they run
against. Use a separate one through `DATABASE_URL` and `DATABASE_URL_OWNER` (tasks, T002).

## 1. Baseline, before the first change

Record which tests fail on the starting commit. `main` is red for other reasons.

```bash
pnpm exec playwright test --workers=1
```

## 2. The defect is reproduced

The end-to-end tests run against unchanged application code. The unit tests run against empty
functions that refuse everything, so that they fail in the comparison and not because a file is
missing.

```bash
pnpm exec vitest run --project core packages/core/tests/money/amount-text.test.ts
pnpm exec playwright test apps/web/tests/e2e/feature-005-amount-entry.spec.ts --workers=1
```

**Expected**: both fail. The end-to-end tests fail because `3,00 €` is stored instead of
`3.000,00 €`, not because an element is missing. The output goes into the pull request.

## 3. After the implementation

```bash
pnpm typecheck
pnpm exec turbo run lint
pnpm lint:boundaries
pnpm test:unit --coverage
pnpm test:integration
pnpm test:isolation
pnpm verify:design-system
pnpm openapi:check
pnpm exec playwright test --workers=1
```

**Expected**: every new test passes, and no test that passed in step 1 fails. `pnpm lint` as a
whole stays red until feature 004, because of the style findings in `globals.css`.

## 4. By hand, on a phone and on a computer

| Step | Expected |
|---|---|
| New commitment, type `3.000` | The field shows `3,000`; saving is refused with the hint about thousands |
| Paste `3.000,00 €` | The field shows `3000,00`; after saving, the list shows 3.000,00 € |
| Type `12.50` | The field shows `12,50` |
| Type `1250`, put the cursor after `12`, type a point | The field shows `12,50`, and the cursor is behind the comma |
| Detail page, edit the only amount | The dialog names the date; after saving, every month from this date shows the new figure |
| Edit one of two amounts | The months of the other amount are unchanged |
| Open the dialog, press Escape | Nothing has changed; the focus is back on the edit button |
| Same steps with a screen reader | Label, date and message are announced |

The complete list of texts and results is in
[contracts/amount-text.md](./contracts/amount-text.md).

## 5. Where each success criterion is proven

| Criterion | Proof |
|---|---|
| SC-001 | Unit tests for all examples; end-to-end tests per form |
| SC-002 | End-to-end tests compare field and stored amount |
| SC-003 | Unit test over at least 1,000 amounts across the range, pasted and typed |
| SC-004 | End-to-end test for the only amount; timed once by hand |
| SC-005 | Scan of the dialog; comparison of the violations with step 1 |
