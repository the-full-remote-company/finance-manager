# Contract: Layout by Width

Implements FR-001 to FR-008, FR-012 and FR-018 to FR-026.

## Widths

| Name | Condition | What changes |
|---|---|---|
| Phone | `width < 48rem` | Structure of the content, text sizes |
| Phone and tablet | `width < 64rem` | Top bar, navigation, target sizes |
| Computer | from `64rem` on | Nothing. No rule of this feature may apply here |

The only exceptions on a computer are invisible: the heading of the monthly plan and the table roles.

## Components on a phone

| Component | Structure |
|---|---|
| Page | Inner spacing `--space-4`, no scrolling area of its own |
| Month (`.month-nav`) | Full width, arrows 44 × 44 at both ends. Stays below the top bar if the screen is at least `30rem` high. Also on the transfers page |
| View switch (`.seg`) | Full width below the month, scrolls away |
| Summary cards (`.kpi-*`) | Remaining amount first, full width. Income and expenses share a line if both fit |
| Category and plan rows, section headers | Name left; percentage, mark and amount right. If they do not fit, they take the next line, on the right |
| Commitment entry (`.cl-row`) | 1. name · 2. rhythm, amount · 3. accounts · 4. deadline, mark · 5. description. "›" on the right. No icon |
| Transfer row | 1. name · 2. source account · 3. share. Amount on the right, beside the name if it fits |
| Amount history, single months | Date and amount, below them the actions |
| Table (accounts, categories) | Name; note or direction; actions with a gap of at least `--space-2`. Column titles only for screen readers |
| Title with action (`.cl-page-header`) | The button takes the full width |
| Forms | Fields take the full width |
| Dialogs | At most as wide and high as the visible screen, scroll inside |

## `Name` (`packages/ui`)

| Input | Meaning |
|---|---|
| `text` | The complete name |
| `className` | Style of the place where it stands |

- Fits: plain text, one line, no stop for the keyboard.
- Cut off below `64rem`: a button named with the complete text, `aria-expanded="false"`, at least 44 pixels high. Pressing it shows the complete name over several lines and sets `aria-expanded="true"`. Pressing it again goes back.
- From `64rem` on: never a button.

Used for: categories (dashboard), lines and sections (plan), sections (commitments), lines and
accounts (transfers), names in both tables. Not inside a commitment entry, which is a target itself.

## What the tests look for

On every page, at 320, 360, 390 and 768 pixels:

1. Neither the page nor any part of it is wider than its place. Exception: a shortened `Name`.
2. Every name, title and amount is exactly one line high.
3. At 360 pixels and more, no name of up to 30 letters is shortened.
4. Every shortened name can be shown completely.
5. Every target is at least 44 × 44. Links within a sentence are exempt.
6. On a phone, no text is smaller than 13 pixels except `.pill`.
