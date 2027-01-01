# Finance Manager

A self-hosted, offline-capable budget planning app for fixed monthly commitments.
Plan your income and expenses by category, see what to transfer between accounts
each month, and track amounts that change over time — without a spreadsheet.

**Stack**: Next.js 16 · tRPC 11 · PostgreSQL 17 · Drizzle ORM · Tailwind CSS v4 ·
`@tfrc/product@1.1.0` · Serwist (service worker) · Vitest · Playwright

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 22 LTS | [nodejs.org](https://nodejs.org) |
| pnpm | 12.4.2 | `corepack enable && corepack prepare pnpm@12.4.2 --activate` |
| Docker Desktop | any current | [docker.com](https://www.docker.com/products/docker-desktop) |
| `age` | 1.1 or newer | `brew install age`. Only for the copies of the online database and their test |

---

## First-time setup

```bash
# 1. Install dependencies (exact versions; @tfrc/* are pinned)
pnpm install

# 2. Copy the environment file — no secrets in the file, only placeholders
cp .env.example .env.local

# 3. Link the web app to the root .env.local
ln -s ../../.env.local apps/web/.env.local   # skip if the symlink already exists

# 4. Start PostgreSQL and Mailpit
docker compose up -d

# 5. Run migrations (creates tables, roles, RLS policies)
pnpm db:migrate

# 6. Start the dev server
pnpm dev
```

The app is now running at **http://localhost:3000** (HTTP, not HTTPS — see note below).

---

## Daily workflow

### Start the environment

```bash
docker compose up -d     # start PostgreSQL (5432) + Mailpit (1025 / 8025)
pnpm dev                 # start Next.js dev server on http://localhost:3000
```

### Stop the environment

```bash
# Stop the dev server: Ctrl-C in the terminal where `pnpm dev` is running

# Stop Docker services (keeps database data)
docker compose stop

# Stop AND remove containers (keeps database volume)
docker compose down

# Stop AND wipe all data (destructive — removes the PostgreSQL volume)
docker compose down -v
```

### Reset the database

```bash
pnpm db:reset    # drops, recreates, migrates, re-seeds (dev fixtures)
```

---

## Environment variables (`.env.local`)

```text
# Database — migrations run as owner; the app connects as the non-owner `app` role.
# Row level security does not apply to the owner, so the app MUST use `app`.
DATABASE_URL_OWNER=postgres://owner:owner@localhost:5432/finance
DATABASE_URL=postgres://app:app@localhost:5432/finance

# Session cookie name. Use the plain name in local dev (see Safari note below).
# In production: __Host-session  (requires HTTPS + Secure flag)
SESSION_COOKIE_NAME=session
SESSION_TTL_HOURS=720

# Rate limiting
AUTH_MAX_ATTEMPTS=10
AUTH_WINDOW_MINUTES=15

# Registration. Only the exact value `true` opens it, and it is read while
# building: build again after a change, or restart `pnpm dev`.
REGISTRATION_OPEN=true

# Email (Mailpit catches everything locally — nothing leaves your machine)
# Use 127.0.0.1, not localhost: on Docker Desktop, Node tries ::1 first and
# the IPv6 proxy intermittently hangs.
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@finance-manager.local
APP_BASE_URL=http://localhost:3000
```

### Mailpit (local email)

All registration confirmation emails are caught by Mailpit.
Open **http://localhost:8025** to read them and click confirmation links.

```bash
# Test that SMTP is working
pnpm --filter @finance/auth mail:test you@example.test
```

---

## Registering an account

This needs `REGISTRATION_OPEN=true` in `.env.local`. Without it, the page says "Registrierung
geschlossen".

1. Open **http://localhost:3000/register**
2. Fill in display name, email, password
3. Open **http://localhost:8025** (Mailpit) — find the confirmation email
4. Click the confirmation link, press **Konto bestätigen**
5. You land on the dashboard

### With a command

This also works while registration is closed, and it is the way to an account online:

```bash
pnpm account:create          # a confirmed account with an empty workspace
pnpm account:set-password    # a new password; signs out all devices
```

Both ask for the address of the database first. Use the one with the role `app`; locally that is
`DATABASE_URL` from `.env.local`. What you type there and as the password is not shown. A database on
another computer is only reached over an encrypted connection with a checked certificate.

> **Safari note**: open `http://` explicitly (not `https://`). If Safari was
> previously redirected to HTTPS (from a production build), clear the cached
> HSTS entry via **Develop → Reset All Cached HSTS Settings**.

---

## Offline mode

The service worker (Serwist) is **only active in the production build**.
To test offline behaviour:

```bash
pnpm build && pnpm start    # builds and starts the production server
# Then go offline in your browser and reload — previously viewed months are readable
```

The dev server (`pnpm dev`) deliberately disables the service worker.

---

## Running the tests

```bash
# Unit tests (packages/core, ui, auth — no database needed)
pnpm test:unit

# Unit tests with coverage report (floors: 90% core, 70% repo-wide)
pnpm test:unit --coverage

# Integration tests (requires Docker + running database)
pnpm test:integration

# Cross-tenant isolation tests (requires Docker)
pnpm test:isolation

# The copy of the online database and its restore (requires Docker and `age`).
# Starts two containers of its own and does not use the running database
pnpm test:backup

# End-to-end tests (requires Docker + running app — builds first)
docker compose up -d
pnpm db:reset
pnpm exec playwright test --workers=1

# The closed registration: builds without the flag, needs port 3000 to be free
pnpm test:e2e:closed

# Run a single e2e spec
pnpm exec playwright test apps/web/tests/e2e/feature-003-plan.spec.ts --workers=1
```

Some runs fail on `main` for known reasons, each solved by another specification. They are listed
with their cause in [docs/known-e2e-failures.md](docs/known-e2e-failures.md).

> Use `--workers=1` for e2e tests on a development machine. Parallel workers
> against one Postgres pool occasionally cause timeouts; CI runners are not
> affected.

---

## Quality gates

Run all gates in the correct order (cheapest signal first):

```bash
pnpm verify
```

Or individually:

```bash
pnpm typecheck           # TypeScript, all 6 packages
pnpm lint                # both of the following:
pnpm lint:code           #   ESLint + dependency-cruiser
pnpm lint:styles         #   Stylelint
pnpm format              # Prettier check
pnpm test:unit           # Vitest unit tests
pnpm test:integration    # Vitest integration tests (needs database)
pnpm test:isolation      # Cross-tenant RLS leak tests (needs database)
pnpm test:backup         # Copy and restore with the real tools (needs Docker and `age`)
pnpm verify:design       # Design system checker of the installed @tfrc/product (warnings fail)
pnpm verify:design-system  # No copied design-system CSS + class contract test
pnpm openapi:check       # Regenerates OpenAPI doc and diffs it
pnpm test:e2e            # Playwright, first with closed registration (port 3000 must be free)
pnpm build               # Production build
pnpm verify:vercel-build # Builds as Vercel does and looks for the password library (no account needed)
```

If you change the tRPC router, regenerate the committed OpenAPI document:

```bash
pnpm --filter @finance/api openapi:generate
```

---

## Project structure

```
apps/
  web/                    Next.js 16 app (App Router, de-DE locale)
    app/
      (auth)/             Register, sign in, confirm, resend
      (app)/              Authenticated routes (layout with sidebar)
        dashboard/        Monthly summary with KPI cards and progress bars
        plan/             Monthly detail — all individual positions per month
        commitments/      List (grouped by category), create, edit, amounts
        transfers/        Per-month transfer instructions between accounts
        settings/         Accounts, categories, data export / account deletion
    sw.ts                 Service worker (read-only offline cache via Serwist)
    messages/de.json      All user-facing strings (next-intl)

packages/
  core/                   Pure domain logic — money, time, projections, dashboard
  db/                     Drizzle schema, SQL migrations, RLS policies
  api/                    tRPC routers, OpenAPI generation
  auth/                   argon2id hashing, session management, audit log
  ui/                     Local components (Amount, Table, DatePicker, Select, Modal)

specs/
  001-recurring-budget-planner/   Feature spec + tasks (US1–US9) — complete
  002-email-verification/         Email confirmation spec + tasks — complete
  003-visual-shell/               Visual shell and UI redesign spec + tasks — complete

decisions/                Architecture Decision Records (ADR 0001–0016)
docs/
  keyboard-traversal.md   Keyboard + screen-reader verification checklist
  pr-description.md       Article compliance statement for the PR
  operations.md           Keys, release, going back, copies and restore
  processors.md           Companies that process data, with purpose and location
  future-features.md      Features the owner wants later
```

---

## Key architectural decisions

| Decision | ADR |
|---|---|
| PostgreSQL 17 in a container, two roles (owner + app) | ADR 0002 |
| Hand-rolled sessions (no NextAuth), argon2id passwords | ADR 0003 |
| Vitest + Playwright test stack | ADR 0004 |
| OpenAPI generated from tRPC, never hand-maintained | ADR 0005 |
| Read-only service-worker cache, no offline write queue | ADR 0006 |
| Confirmation email sent after the HTTP response (enumeration resistance) | ADR 0011 |
| Dependabot + pnpm audit for dependency security | ADR 0012 |
| Hosting on Vercel and Neon, both in Frankfurt | ADR 0015 |
| Exception from EU-only hosting while one household uses the app | ADR 0016 |

Full ADRs: `decisions/`

---

## Common tasks

### Add a new page

1. Create `apps/web/app/(app)/your-route/page.tsx`
2. Add the page to the list with its icon in `apps/web/lib/pages.ts`, which the navigation and the top bar use
3. Add i18n strings to `apps/web/messages/de.json`
4. Write an e2e test in `apps/web/tests/e2e/`

### Add a new API procedure

1. Write the procedure in `packages/api/src/routers/`
2. Mount it in `packages/api/src/router.ts`
3. Regenerate the OpenAPI document: `pnpm --filter @finance/api openapi:generate`
4. Write integration tests in `packages/api/tests/`

### Add a database table

1. Write the SQL migration in `packages/db/migrations/`
2. Add the Drizzle schema in `packages/db/src/schema/`
3. Export it from `packages/db/src/schema/index.ts`
4. Write an isolation test in `packages/db/tests/isolation/`
5. Run `pnpm db:migrate`

### Reset and start fresh

```bash
docker compose down -v        # wipe the database volume
docker compose up -d          # start fresh containers
pnpm db:migrate               # recreate the schema
pnpm dev                      # start the dev server
```

---

## Dependency updates

Dependabot opens pull requests every Monday for minor/patch updates and
immediately for security fixes. Each PR runs the full CI suite.

```bash
# Manual vulnerability scan
pnpm audit --audit-level moderate

# Apply a transitive vulnerability not yet fixed upstream:
# Add to pnpm-workspace.yaml under "overrides" with the patched version
```

---

## Branches and releases

- **A specification with one pull request** goes directly into `main`. So do urgent corrections.
- **A specification with several pull requests** gets its own branch from `main`, named
  `feature/<number>-<name>`, for example `feature/012-hosting`. Its pull requests go into that branch.
  One last pull request brings the complete feature into `main`. So `main` never contains half a
  feature, and a correction can go online while a feature is still being built.
- The same 12 checks run for both, and only the owner merges.
- **A merge puts nothing online.** The owner starts a release by hand, and it takes the latest `main`
  ([docs/operations.md](docs/operations.md#release)).

### Database changes

During a release, the old version of the app runs for a moment on the changed database. Going back to
the old version does not undo the change either. So a database change may only **add** at first: a new
table, or a new column that is optional or has a default. Removing or renaming something
takes two releases:

1. Add the new column and let the app use it.
2. Remove the old one in a later release, when no running version needs it any more.

---

## Production deployment

### Online, for one household

The app runs on Vercel and its database on Neon, both in Frankfurt and free of charge
([ADR 0015](decisions/0015-hosting-on-vercel-and-neon.md)). This is an exception for the owner's
household, and registration stays closed
([ADR 0016](decisions/0016-household-exception.md)). Who processes which data is listed in
[docs/processors.md](docs/processors.md).

How to release, go back, create accounts, and make and restore copies:
[docs/operations.md](docs/operations.md).

### Self-hosted

The app also runs without these providers, as a single `next start` process with PostgreSQL 17. CI
proves it on every pull request.

Two database roles are needed. The **owner role** applies the database changes and needs `BYPASSRLS`,
otherwise nobody can sign in. The role **`app`** is used by the running app and must not have it.

```bash
# Only for the three database steps, never for the running app
export DATABASE_URL_OWNER='postgres://owner:<password>@<host>:5432/<database>'

# 1. Once: create the role `app`. Later only to change its password
APP_DB_PASSWORD='<password of app>' psql "$DATABASE_URL_OWNER" -f packages/db/scripts/create-app-role.sql

# 2. Check the rights of both roles
psql "$DATABASE_URL_OWNER" -f packages/db/scripts/verify-roles.sql

# 3. Before every new version: apply the database changes
pnpm db:migrate

# 4. Build and start, in an environment with the variables below
pnpm build
pnpm start
```

Registration is closed in this build. To open it, set `REGISTRATION_OPEN=true` **before**
`pnpm build`. Changing it for the running app has no effect.

```text
DATABASE_URL=postgres://app:<password of app>@<host>:5432/<database>
SESSION_COOKIE_NAME=__Host-session
SESSION_TTL_HOURS=720
AUTH_MAX_ATTEMPTS=10
AUTH_WINDOW_MINUTES=15
SMTP_HOST=...
SMTP_PORT=...
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM=noreply@your-domain.com
APP_BASE_URL=https://your-domain.com
```

> The `__Host-` session cookie prefix requires HTTPS with no `Domain` attribute
> and `Path=/`. Do not set `SESSION_COOKIE_NAME=__Host-session` on plain HTTP.
