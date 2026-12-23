# Quickstart: Prove That the Release Is Adopted

## Prerequisites

Docker is running, dependencies are installed, `.env.local` exists (see `README.md`). The tests
empty the database they run against. Use a separate one through `DATABASE_URL` and
`DATABASE_URL_OWNER`, never the owner's database `finance`.

```bash
docker compose up -d --wait
pnpm db:migrate
```

## 1. Baseline, once on `main`

- `pnpm lint:styles` reports 77 findings.
- The released checker reports 6 violations and 1 warning (research, R3).
- `pnpm exec playwright test --workers=1` fails the 41 runs listed in `docs/known-e2e-failures.md`.
- Screenshots of all 12 screens at 412 × 915 and 1280 × 800, with made-up data (research, R15).
  They go to a folder that git ignores.

## 2. The installed version is the pinned one (FR-001)

```bash
pnpm why @tfrc/product
pnpm why @tfrc/foundation
```

**Expected**: only 1.2.5 and 1.2.3. The output goes into `verification.md`.

## 3. The check fails when it should (FR-006 to FR-008, SC-002)

Run the fixtures of [contracts/checks.md](./contracts/checks.md) one at a time. **Expected**: a raw
colour, a primitive token, an allowed raw value and a missing installation each fail with
exit code 1. A clean copy passes. While the design system is missing, no network request is made.

## 4. Readable text (FR-013, FR-026, SC-004)

```bash
pnpm exec playwright test --workers=1
```

**Expected after pull request 4**: none of the 30 contrast runs fails. Only the 11 phone-layout runs
remain, and `docs/known-e2e-failures.md` lists only those. A run that fails for any other reason is
reported to the owner.

## 5. Typefaces and hidden labels (FR-016, FR-019, SC-005)

The end-to-end tests of feature 004 check, at both sizes:

- the three families are loaded (`document.fonts.check`),
- no request goes to a host other than the app,
- "Ausgabe" before an amount takes no visible space and is still in the accessibility tree.

Offline: after one visit, switch the browser offline and open the dashboard. **Expected**: the same
typefaces. The font files appear in the service worker's precache list (`public/sw.js` after
`pnpm build`).

## 6. Screenshots for the owner (FR-020, FR-027, SC-006)

Before each pull request that can change the look (2 to 5), take the screenshots again and show
the owner before and after side by side. **Expected**: only the changes the spec names. At
1280 px, nothing that was on one line wraps or is cut off. Pull request 3 must show no difference
at all. Only problems the owner finds go into `verification.md`.

## 7. All checks

```bash
pnpm typecheck
pnpm lint:code
pnpm lint:styles
pnpm format
pnpm verify:image-pins
pnpm verify:design
pnpm verify:design-system
pnpm test:unit
pnpm test:integration
pnpm test:isolation
pnpm openapi:check
pnpm exec playwright test --workers=1
pnpm build
```

**Expected at the end**: everything passes, except the 11 phone-layout runs of the end-to-end check.
