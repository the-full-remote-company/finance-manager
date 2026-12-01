# Feature 003 — Visual Shell and UI Redesign

**Input**: User feedback after feature 001/002 delivery — the application had no
persistent navigation, no visual hierarchy, and no layout structure. The user
provided a screenshot of Finanzfluss as the reference aesthetic: clean sidebar,
indigo top bar, card-based content, grouped commitment lists.

**Constraint**: All visual work must use `@tfrc/product@1.1.0` tokens exclusively.
No raw colour literals anywhere (enforced by ESLint). Existing Articles I–IX
remain binding.

---

## Problem statement

After US1–US9 delivered a fully functional budget planner, the application:

- Had no persistent navigation — users typed URLs manually
- Showed all pages as unstyled text with no visual hierarchy
- Had a commitment list with 83 flat rows and no grouping
- Had no way to view which individual positions were active in a chosen month
- Was unusable on Safari because the dev server sent HSTS and
  `upgrade-insecure-requests` over HTTP

---

## What was built

### App shell (Phase 1)

A persistent layout wrapping every authenticated route:

- **Top bar** (`app-topbar.tsx`) — indigo background (`--product-capital`), app
  name, display name, sign-out button. Client Component (needs sign-out mutation
  and session display name from tRPC).
- **Sidebar** (`app-nav.tsx`) — 13 rem, white background, border-right. Links to
  Dashboard, Monatsplan, Verpflichtungen, Überweisungen, Einstellungen (Konten,
  Kategorien, Datenverwaltung). Active link highlighted with indigo left border.
  Client Component (needs `usePathname` for active state).
- **Layout** (`(app)/layout.tsx`) — Server Component; imports the two client
  sub-components. Keeps the client boundary minimal.

### Dashboard redesign (Phase 2)

The existing `dashboard.month` data was already complete; the page was rewritten
to use it visually:

- **Month navigator** — `‹ Dezember 2026 ›` with `Intl.DateTimeFormat` formatting
  (not ISO string). Presentation toggle (Kassenwirksam / Geglättet) on the same row.
- **Three KPI cards** — Einnahmen · Ausgaben · Verfügbar. The Verfügbar card uses
  `--color-gain-tint` / `--color-danger-bg` background to communicate budget health
  without text alone (Article IV).
- **Category rows with progress bars** — each expense category shows its
  percentage of income as a thin indigo bar, fulfilling FR-033's "exact rational"
  contract at the display boundary.
- **Reserves section** — separate card, `.pill` label (not `.pill--gain` or
  `--loss` per Article V).

### Commitment list redesign (Phase 3)

The flat 83-row table was replaced by a **grouped-by-category** layout:

- One card per category (income group + one expense group per category name).
- Each card header shows the category name and the total for that group.
- Each row: icon square (first letter of category, green for income / neutral for
  expense), bold name, account subtitle (source → destination for transfers),
  rhythm short text, amount, edit button.
- Notice-deadline pill visible inline when within 30 days.

### Monthly plan page (Phase 4)

New route `/plan` — "Monatsplan" in the sidebar. Uses `dashboard.month` with
the same month navigation and presentation toggle as the dashboard, but renders
**all individual lines** within each category rather than just totals:

- Income card: all income commitments for the month.
- One expense card per category: all individual positions with their computed
  amount (smoothed or cash depending on presentation).
- Smoothed-but-not-due lines get a `∼ geglättet` badge.
- Reserve cards below.

### Dev-server HTTPS fixes (Phase 5)

Three issues that caused Safari to refuse `http://localhost:3000`:

1. `Strict-Transport-Security` header sent over HTTP → now only in production.
2. `upgrade-insecure-requests` in the CSP → now only in production.
3. `__Host-` session cookie prefix requires `Secure` → `.env.local` uses plain
   `session` name in dev; `Secure` flag gated on the cookie name prefix.

---

## Articles

| Article | How satisfied |
|---|---|
| I — Tenancy | No new routes or procedures. All authenticated pages go through the existing `protectedProcedure` / `withWorkspace` middleware. |
| II — Money | `formatKpi()` converts bigint → number only at the display boundary. `Amount` component unchanged. |
| III — TDD / coverage | **Retroactively addressed in Phase 6** (this spec's final phase): e2e tests for the plan page, commitments list and app shell were written after implementation. |
| IV — Accessibility | All new interactive elements have ARIA labels. KPI cards convey budget status by background colour AND label text. `.pill` badges are text-first. Axe scans added in Phase 6. |
| V — Design system | Every CSS rule uses `var(--...)` token references. No hex, rgb, hsl, oklch literals in source files. `--color-gain` / `--color-loss` only on the Verfügbar KPI card (literal money direction). PROMOTE.md updated. |
| VI — OpenAPI | No new procedures. |
| VII — CI | Typecheck and lint pass. |
| VIII — Personal data | No new error payloads, no new logging. |
| IX — No weakening | No test, lint rule or gate was weakened. |
