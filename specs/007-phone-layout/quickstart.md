# Quickstart: Prove That the Phone Layout Works

Rules and states: [contracts/layout.md](contracts/layout.md),
[contracts/navigation.md](contracts/navigation.md), [data-model.md](data-model.md).

## Prerequisites

- `docker compose up -d`, dependencies installed.
- Test databases `finance_004` and `finance_004_it`. **Never `finance`.**
- For a local server: `DATABASE_URL` with the test database, `SESSION_COOKIE_NAME=__Host-session`, and `PORT`, `APP_BASE_URL` and `E2E_BASE_URL` with a free port. Port 3000 may be in use by the owner.

## 1. Images before the change

On `main`, before pull request 1, with the config in `screens/`. It takes all 12 pages at 390, 768,
1024 and 1280 pixels. Expected: 48 images in `screens/out`, which git ignores.

## 2. Layout tests

```bash
pnpm exec playwright test feature-007
```

Expected before the change: failures that name what is cut off. Afterwards: all pass.

## 3. All end-to-end tests

Phone and computer size at the same time, each with its own server and database. Expected: 0 failed
runs after pull request 2. Any other result is compared with `docs/known-e2e-failures.md` and
reported.

## 4. Computer layout unchanged

Run step 1 again in comparison mode at 1024 and 1280 pixels. Expected: no difference, with the time
of loading masked.

## 5. By hand: keyboard and screen reader

At 390 pixels, on the dashboard and in the commitment list: open the menu, go through it, close it
with Escape, choose a page, open a commitment, go back. With VoiceOver: the button says whether the
menu is open, the open page is announced, an entry is read as "… bearbeiten". The result goes into
`verification.md` and the pull request.

## 6. On a real phone (owner)

Open the app on your own phone, in the browser and installed. Read the month, change it while
scrolled down, add a commitment, find it, turn the phone sideways. This is also the only check in
Safari, if the phone is an iPhone.

## 7. Everything

```bash
pnpm verify
```

Expected: all parts pass.
