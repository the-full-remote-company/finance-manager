# Quickstart: Prove That It Works

Rules: [contracts/calculation.md](contracts/calculation.md), [contracts/api.md](contracts/api.md),
[data-model.md](data-model.md).

## Prerequisites

- `docker compose up -d`, dependencies installed.
- Separate test databases. **Never `finance`.**

## 1. Calculation

```bash
pnpm exec vitest run --project core
```

Expected: all pass, among them the four examples of the contract, constant contributions over 24
months (SC-003), and parts that add up exactly (SC-002). The existing tests of the overview pass
unchanged.

## 2. Database

```bash
pnpm test:isolation
pnpm test:integration
```

Expected: every new table has a policy and a leak test. The migration test fills the database of the
previous version, runs the migrations and finds the same totals in all months and both views (SC-004).
Run as a role that cannot bypass row level security, the conversion stops with an error.

## 3. The test household

Enter the household from the images in [preview/](preview/), by the end-to-end test or by hand. Open
"Daueraufträge" for January, February and March 2027.

Expected for February: five changes as in the image, 851,02 € and 567,34 €. March: "Nichts zu tun".

Then enter a music subscription of 12 € that only Alex bears, from March on. Expected for March: one
change, 863,02 €, previously 851,02 €. The subscription itself is paid by direct debit and not listed.

## 4. Going back

Start the previous version with the changed database. Expected: all pages open, and the totals are the
same. An entry of the kind "Altersvorsorge" counts as "Rücklage".

## 5. By hand

- Keyboard and screen reader: "Daueraufträge", the shares dialog, both forms.
- Phone: open a month, go offline, open it again.
- Export the data and look for people, shares and Umbuchungen. Then delete the test account.
