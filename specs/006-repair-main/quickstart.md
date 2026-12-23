# Quickstart: Prove That `main` Is Repaired

## Prerequisites

Docker is running, dependencies are installed, `.env.local` exists (see `README.md`). The tests empty
the database they run against. Use a separate one through `DATABASE_URL` and `DATABASE_URL_OWNER`.

```bash
docker compose up -d --wait
pnpm db:migrate
```

## 1. Baseline

Record the failing end-to-end tests of the starting commit (53).

```bash
pnpm exec playwright test --workers=1
```

## 2. Formatting changes nothing

Every formatted file is compiled before and after. **Expected**: identical results, and no other
change in the pull request.

## 3. The defects are reproduced first

The new tests run against the unchanged pages.

**Expected**: they fail because of the wrong month, the missing word "Fehlbetrag", the minus in front
of an income or the missing deadline, not because an element cannot be found for another reason. The
output goes into the pull request.

## 4. After the implementation

```bash
pnpm typecheck
pnpm lint:code
pnpm lint:styles
pnpm format
pnpm verify:image-pins
pnpm audit --audit-level moderate
pnpm test:unit
pnpm test:integration
pnpm test:isolation
pnpm verify:design-system
pnpm openapi:check
pnpm exec playwright test --workers=1
pnpm build
```

**Expected**: everything as in [contracts/checks.md](./contracts/checks.md). No test that passed in
step 1 fails.

## 5. By hand

Test data: one expense of 900,00 € from this month on, transferred to a second account, with a notice
deadline and a long description. In the browser's developer tools, slow the network down.

| Step | Expected |
|---|---|
| Dashboard, plan and transfers: go back and forth quickly | Always the figures of the month in the heading, otherwise "Wird geladen …" |
| Switch the network off, go to a month not seen before | The offline notice, no figures |
| Dashboard without income | "Fehlbetrag", `-900,00 €` |
| Open an income | Its history shows `+…` |
| Commitment list on a computer | Deadline and complete description below the name |
| Dashboard with a screen reader, change the month | Title "Übersicht"; loading is announced |
