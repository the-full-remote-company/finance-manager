# Technical Plan — Feature 003

## Architecture decisions

### Server Component layout + Client Component sub-trees

Next.js layouts are Server Components by default. `usePathname` and tRPC
mutations cannot run in a Server Component. The shell is therefore split:

```
app/(app)/layout.tsx          ← Server Component (zero JS in the bundle for the shell itself)
  ├── _components/app-topbar.tsx  ← "use client" (sign-out mutation, display name)
  └── _components/app-nav.tsx     ← "use client" (usePathname for active state)
```

This keeps the client boundary narrow: only the two interactive sub-components
ship client JS, not the entire layout.

### CSS architecture

All visual styles live in `apps/web/app/globals.css` as plain CSS utility
classes layered on `@tfrc/product` tokens. No CSS-in-JS, no Tailwind utility
classes for colour. The token reference pattern (`var(--color-accent)`) means
the design system can update the palette without touching app source files.

New namespaces introduced:

| Prefix | Purpose |
|---|---|
| `.app-*` | App shell (top bar, sidebar, content area) |
| `.month-nav*` | Month navigator control |
| `.kpi-*` | Three-column KPI summary cards |
| `.dash-*` | Dashboard header row (nav + toggle on one line) |
| `.cat-row*` | Category rows in the dashboard (with progress bar) |
| `.cl-*` | Commitment list (grouped layout) |
| `.pl-*` | Monthly plan page (line-level rows) |
| `.card` | Generic white card container |
| `.progress-*` | Progress bar track + fill |

### Month data reuse

The plan page (`/plan`) uses the same `dashboard.month` tRPC endpoint as the
dashboard. No new API procedure was introduced. The only difference is that the
plan page renders `lines[]` within each category, while the dashboard renders
only the category `total`.

### Dev HTTPS fix

Three CSS/HTTP security headers that are correct in production break the HTTP
dev server on Safari. Both are now gated on `process.env.NODE_ENV`:

```typescript
// next.config.ts
const isDev = process.env.NODE_ENV !== "production";
// HSTS omitted in dev
// upgrade-insecure-requests omitted in dev (proxy.ts)

// packages/api/src/create-context.ts
const isSecureContext = cookieName.startsWith("__Host-");
// Secure flag only when __Host- prefix is active
```

`.env.local` uses `SESSION_COOKIE_NAME=session` (no `__Host-` prefix) for the
local dev server. Production deployments set `SESSION_COOKIE_NAME=__Host-session`.

## Open questions

None. The visual redesign is complete for the current scope.
