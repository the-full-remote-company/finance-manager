# Contract: Top Bar and Navigation

Implements FR-009 to FR-011 and FR-013 to FR-017. Applies below `64rem`. From `64rem` on, top bar
and side navigation are as before, and the menu button does not exist for anyone.

## Top bar

- Left: button with three lines and "Menü". Beside it the name of the page. Nothing else.
- 56 pixels high, stays at the top, never wraps. At 320 pixels, "Verpflichtung bearbeiten" must fit.
- The name of the app, the user name and "Abmelden" are not shown in the bar.

## Menu

| Action | Result |
|---|---|
| Menu button | Opens or closes. It says which (`aria-expanded`) and stays at the same place |
| Tab after opening | Goes from the button to the first entry |
| Escape | Closes, focus on the button |
| Choosing a page, also the open one | Closes |
| Back button of the browser | Closes |
| Width reaches `64rem` | Closes, the side navigation is there, the content is usable |

- Order: four main pages, "Einstellungen" with three pages, user name, "Abmelden".
- The open page has `aria-current="page"`, a bar at the side and bold text, as today.
- While open: the content is `inert`, the page behind does not scroll, the menu scrolls inside itself.
- At every width, exactly one "Abmelden" can be seen, reached and heard.

## Page titles

- Every page has exactly one `<h1>`. Below `64rem`, pages with the top bar keep it for screen readers only. Sign-in, registration and confirmation have no top bar and keep a visible title.
- Below `64rem`, new and opened commitments start with a link "Verpflichtungen" back to the list.
- "Zum Inhalt springen" appears over the top bar while it has the focus and takes no space otherwise.

## Existing tests

| Test | Change | Still checks |
|---|---|---|
| `feature-003-shell`: sidebar links, settings links | Opens the menu first at phone size | Marked page, change of the mark after a click |
| `feature-003-plan`: reachable via sidebar | Opens the menu first at phone size | The plan opens |
| `feature-003-shell`, `us3-offline`, `us4-confirmed-sign-in`: "Abmelden" | Opens the menu first at phone size | Signing out and what follows |
| `feature-006-commitment-list`: height below 150 pixels when narrow | Replaced (FR-028) | The complete description is visible, and nothing is wider than the entry |
| `table.test.tsx`: `<table>` | Accepts attributes | Real table, and none when empty |

A helper `openMenu(page)` does nothing when the side navigation is visible. No test is skipped or
removed.
