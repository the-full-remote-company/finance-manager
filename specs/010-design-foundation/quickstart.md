# Quickstart: Prove That the New Look Works

Rules: [contracts/components.md](contracts/components.md), [contracts/outlook.md](contracts/outlook.md),
[data-model.md](data-model.md).

## Prerequisites

- `docker compose up -d`, dependencies installed.
- Separate test databases. **Never `finance`.**

## 1. Amounts first

```bash
pnpm exec vitest run --project core packages/core/tests/dashboard
pnpm exec vitest run --project integration packages/api/tests/dashboard-outlook.test.ts packages/api/tests/dashboard-month.test.ts
```

Expected: all pass. The existing tests in `aggregate.test.ts` keep their amounts. Only expectations
about order may change.

## 2. Components and style checks

```bash
pnpm exec vitest run --project ui
pnpm lint:styles && pnpm verify:design && pnpm verify:design-system
```

Expected: no violation, no warning.

## 3. Pages

```bash
pnpm exec playwright test feature-010
```

Checks at 320, 390, 768 and 1280 pixels: nothing cut off or wider than the screen, no text below 13
pixels, borders of fields at least 3:1, targets at least 44 pixels, no serious finding of the
accessibility scan, all of it also with 200 % text and forced colours.

## 4. The same amounts before and after

Made-up workspace with every rhythm, a reserve, a change of amount and a single-month amount. Read
every amount on all pages on `main` and on the branch, for one month with a surplus and one with a
shortfall. Expected: equal, except that expenses with reserves appear as two amounts (SC-004).

## 5. By hand

- Keyboard: skip link, navigation, month, view, list of the twelve months, a complete form.
- Screen reader: the open page, the summary, the chart as one image, the list as a table.
- Offline: open the overview, disconnect, reload. Summary and twelve months are readable.

The result goes into `verification.md` and the pull request.

## 6. Owner

Compare the 12 pages with the images in `preview/` on a computer and on the own phone (SC-001).

## 7. Everything

```bash
pnpm verify
```

Expected: all parts pass.
