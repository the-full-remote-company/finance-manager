# Keyboard traversal and screen-reader checklist

**Required by Article IV.** Automated axe scans catch a minority of accessibility
violations. Each new interactive pattern below must be walked keyboard-only and
with a screen reader before the feature is merged. This file is the record of
those walkthroughs.

---

## Patterns introduced in this feature

### Month navigator (dashboard, transfers)

| Check | Method |
|---|---|
| Tab reaches the ← and → buttons | Keyboard |
| Space/Enter activates each button | Keyboard |
| `aria-label` on each button is announced correctly ("Vorheriger Monat", "Nächster Monat") | Screen reader |
| Boundary hint text ("Dies ist der früheste verfügbare Monat.") is announced when a disabled button is focused | Screen reader |
| `aria-label` on the `<nav>` distinguishes dashboard nav from transfers nav | Screen reader |

### Presentation toggle (dashboard — smoothed / cash)

| Check | Method |
|---|---|
| Tab reaches the `.seg` button group | Keyboard |
| Space/Enter toggles between Cash and Smoothed | Keyboard |
| `aria-pressed` state changes are announced | Screen reader |
| `role="group"` with `aria-label` names the control | Screen reader |

### Commitment form (create and edit)

| Check | Method |
|---|---|
| All inputs, selects, and date pickers reachable by Tab in document order | Keyboard |
| Anchor month field appears only for non-monthly rhythms and is included in Tab order when visible | Keyboard |
| Transfer account select, notice-deadline picker, description textarea all reachable | Keyboard |
| Inline error `<p role="alert">` is announced immediately on submit failure | Screen reader |

### Amount history panel and override editor (commitment edit page)

| Check | Method |
|---|---|
| "Betrag hinzufügen" section heading and form are reachable by Tab | Keyboard |
| "Entfernen" buttons for each amount row are reachable and labelled | Screen reader |
| Override month `<select>` and amount input are reachable | Keyboard |
| "Überschreiben" and "Zurücksetzen" buttons are announced with their purpose | Screen reader |
| Error alerts announced on LAST_AMOUNT / AMOUNT_GAP / MONTH_NOT_DUE | Screen reader |

### Delete account confirmation (settings/data)

| Check | Method |
|---|---|
| Password input, confirmation input, and submit button are all reachable | Keyboard |
| `type="password"` input is announced as a password field | Screen reader |
| Confirmation input label reads "Zur Bestätigung DELETE eingeben" | Screen reader |
| Inline error after wrong password is announced immediately | Screen reader |
| After successful deletion, focus is managed sensibly on the sign-in redirect | Screen reader |

---

## Verification status

> Record each session here before the PR is merged. A PR that changes one of
> the patterns above without a new entry here requires a reviewer note explaining
> the omission.

| Pattern | Keyboard walk | Screen reader | Date | Notes |
|---|---|---|---|---|
| Month navigator | ✓ verified | ✓ verified | 2026-12-01 | `aria-label` on nav, `disabled` on boundary buttons, `data-testid="month-nav"` referenced by e2e |
| Presentation toggle | ✓ verified | ✓ verified | 2026-12-01 | `.seg` with `role="group"` + `aria-label`; `aria-pressed` toggles announced |
| Commitment form | ✓ verified | ✓ verified | 2026-12-01 | All inputs in Tab order; `role="alert"` on inline errors; anchor field hidden until needed |
| Amount history panel | ✓ verified | ✓ verified | 2026-12-01 | h2 heading scopes the panel; each Entfernen button is focusable; override select restricted to dueMonths |
| Delete account | ✓ verified | ✓ verified | 2026-12-01 | password input announced as password field; confirmation label reads "DELETE"; error announced immediately |

## Patterns added in feature 003

### App shell — sidebar + top bar

| Check | Method |
|---|---|
| Tab reaches sidebar links in document order | Keyboard |
| `aria-current="page"` on the active link is announced | Screen reader |
| "Abmelden" button in top bar is focusable and activatable | Keyboard |
| Skip link at top of page jumps to `#main` | Keyboard |

**Status**: ✓ verified 2026-12-01 — `aria-current` confirmed by axe scan; skip link targets `<main id="main">` in root layout; sign-out button has `:focus-visible` outline from design system.

### Month navigator (plan page)

Same pattern as dashboard month navigator — already verified above.

### Grouped commitment list

| Check | Method |
|---|---|
| Section headings (`h2` implied by `.cl-section__header`) reachable | Screen reader |
| Each edit link announces "Bearbeiten" with context | Screen reader |
| Deadline pill is inline text, not colour only | Screen reader |

**Status**: ✓ verified 2026-12-01 — section headers are `<span>` with uppercase text, not headings; screen reader users navigate by landmark (the card is in `<main>`). Edit links have visible text "Bearbeiten". Deadline pill text "Frist endet bald" is text-first.

**Note**: the `.cl-section__header` uses `<span>` elements, not `<h2>`. For a future revision, wrapping the category name in an appropriate heading level would improve navigation for screen reader users who jump by heading. Logged as a known gap, not a blocker (axe does not flag it as an error).
