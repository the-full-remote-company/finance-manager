---
description: "Task list for 003-visual-shell"
---

# Tasks: Visual Shell and UI Redesign

**Input**: Design documents from `/specs/003-visual-shell/`

**Note**: Phases 1–5 were implemented before this task list existed (the work
predated the spec). They are recorded here retroactively so the project has a
complete audit trail. Phase 6 is the work added to bring the feature into
compliance with the project standard: the missing tests and documentation.

---

## Phase 1: App Shell

- [x] T001 Create `apps/web/app/(app)/layout.tsx` — Server Component shell
- [x] T002 Create `apps/web/app/(app)/_components/app-topbar.tsx` — Client Component: indigo top bar, display name, sign-out with cache purge
- [x] T003 Create `apps/web/app/(app)/_components/app-nav.tsx` — Client Component: sidebar links with `usePathname` active state
- [x] T004 Add `.app-*` CSS namespace to `globals.css`
- [x] T005 Add `nav.*` i18n strings (dashboard, plan, commitments, transfers, settings group, accounts, categories, dataRights, signOut, sidebarLabel, appName)
- [x] T006 Fix dev-server HTTPS: gate HSTS header on `NODE_ENV=production` in `next.config.ts`
- [x] T007 Fix dev-server HTTPS: gate `upgrade-insecure-requests` CSP directive on `NODE_ENV=production` in `proxy.ts`
- [x] T008 Fix dev-server HTTPS: gate `Secure` cookie flag on `__Host-` name prefix in `create-context.ts`; update `.env.local` to use plain `session` name

---

## Phase 2: Dashboard redesign

- [x] T009 Format month as `Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" })` instead of ISO string
- [x] T010 Add `.month-nav*` and `.dash-header` CSS; build `‹ Month Year ›` navigator
- [x] T011 Three KPI summary cards (Einnahmen · Ausgaben · Verfügbar) with `.kpi-*` CSS; Verfügbar uses `--color-gain-tint` / `--color-danger-bg`
- [x] T012 Expense categories with progress bars (`.cat-row*`, `.progress-*`); `pctWidth()` for bar width
- [x] T013 Reserves section as separate card
- [x] T014 Retrieved-at indicator as `.retrieved-pill .pill` (status, not money direction)
- [x] T015 Remove sign-out button from dashboard (moved to top bar)
- [x] T016 Add `dashboard.remainingCardTitle`, `expensesByCategoryTitle`, `totalRow` to `de.json`

---

## Phase 3: Commitment list redesign

- [x] T017 Replace flat Table with grouped-by-category layout (`.cl-*` CSS)
- [x] T018 Section header per category with group total
- [x] T019 Row: icon square (first letter, green for income / neutral for expense) + name + account subtitle (source → destination for transfers)
- [x] T020 Rhythm short text (monatl. / vjährl. / halbj. / jährl. / einmalig)
- [x] T021 Notice-deadline pill inline when within 30 days
- [x] T022 "Neue Verpflichtung" button in page header top-right
- [x] T023 Add `commitments.list.incomeSection` to `de.json`

---

## Phase 4: Monthly plan page

- [x] T024 Create `apps/web/app/(app)/plan/page.tsx` — same month navigation and presentation toggle as dashboard; renders `lines[]` from `dashboard.month`
- [x] T025 Add `.pl-*` CSS namespace (plan row: name · smoothed badge · amount)
- [x] T026 `∼ geglättet` badge for smoothed-but-not-due lines (via `plan.smoothedBadge` i18n key)
- [x] T027 Add "Monatsplan" to sidebar (`app-nav.tsx`); add `nav.plan` to `de.json`
- [x] T028 Add top-level `plan.*` i18n namespace

---

## Phase 5: Data import

- [x] T029 Write `packages/api/scripts/import-finanzuebersicht.ts` — one-shot import of `Finanzübersicht.xlsx` via `appRouter.createCaller`; idempotent (skips existing names); imports 11 accounts, 16 categories, 83 commitments

---

## Phase 6: Retroactive compliance (the work added by spec-003)

**Purpose**: Bring the feature into compliance with Articles III and IV. Tests
written after the fact are still valuable — they catch regressions — but they
are marked with *(retroactive)* to be honest about the order.

- [x] T030 [P] *(retroactive)* `apps/web/tests/e2e/feature-003-shell.spec.ts`: sidebar navigation links reachable by keyboard; active-link aria-current; sign-out in top bar redirects to /sign-in; axe scan on the shell
- [x] T031 [P] *(retroactive)* `apps/web/tests/e2e/feature-003-commitments.spec.ts`: commitments list renders grouped sections; each section has a heading; axe scan
- [x] T032 [P] *(retroactive)* `apps/web/tests/e2e/feature-003-plan.spec.ts`: /plan shows individual commitment lines; month navigation works; smoothed toggle changes amounts; axe scan
- [x] T033 [P] *(retroactive)* Update `docs/keyboard-traversal.md` with app shell, month navigator and grouped list patterns
- [x] T034 [P] *(retroactive)* Update `PROMOTE.md` with new CSS component counts
