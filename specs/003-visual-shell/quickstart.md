# Quickstart — Feature 003

No new services, database tables, or environment variables beyond what
feature 001/002 already require.

## Dev server

```bash
docker compose up -d        # PostgreSQL + Mailpit already running from feature 001/002
pnpm dev                    # http://localhost:3000 (HTTP, not HTTPS)
```

**Safari note**: the dev server must be opened via `http://` not `https://`. If
Safari previously cached an HSTS entry for localhost, run:

```
Safari → Develop → Reset All Cached HSTS Settings
```

## Running the visual tests

```bash
pnpm test:e2e               # includes feature-003-*.spec.ts
pnpm exec playwright test apps/web/tests/e2e/feature-003-shell.spec.ts --workers=1
pnpm exec playwright test apps/web/tests/e2e/feature-003-plan.spec.ts --workers=1
```

## Working on CSS

All styles are in `apps/web/app/globals.css`. The file is imported once in the
root layout. Only `var(--...)` token references are permitted — no raw colour
literals (enforced by ESLint's `no-restricted-syntax` rule).

## Working on the navigation

Sidebar links: `apps/web/app/(app)/_components/app-nav.tsx`
Top bar: `apps/web/app/(app)/_components/app-topbar.tsx`
Shell layout: `apps/web/app/(app)/layout.tsx`
