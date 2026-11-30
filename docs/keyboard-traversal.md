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
| Month navigator | — | — | — | Pending |
| Presentation toggle | — | — | — | Pending |
| Commitment form | — | — | — | Pending |
| Amount history panel | — | — | — | Pending |
| Delete account | — | — | — | Pending |
