# Feature Specification: Phone Layout

**Feature Branch**: `007-phone-layout`

**Created**: 2026-12-19

**Status**: Implemented on 2026-12-22 (approved on 2026-12-19). Addition of 2026-12-21 approved on 2026-12-21 (FR-032, SC-010, exceptions in FR-024 and FR-025). Limit in FR-003 decided by the owner on 2026-12-22

**Input**: User description: "The app must be usable on a phone. Names must never wrap onto a second
line. Larger components need a better structure on small screens, probably with more breakpoints."
(owner, 2026-12-18)

## Clarifications

### Session 2026-12-19

- Q: How does the navigation work on a phone? → A: A menu button at the top left. The bar beside it always shows which page is open, as in Finanzfluss Copilot. The first sketch did not say where the user is.
- Q: Does this specification also bring a more modern look? → A: No. The look is designed separately (design foundation). This specification only decides structure and behaviour.
- The owner asked for a check of the whole proposal against UX best practices. Its results are part of the requirements below. Findings and sources: [ux-review.md](ux-review.md).
- Q: Is the look designed first, or is this built first? → A: This is built now, in today's look.
- Found while planning, confirmed by the owner with the plan: a name that is shown completely on request may wrap (FR-002). The month only has to stay visible on screens at least 480 pixels high (FR-012). Income and expenses stand below each other when their amounts do not fit side by side.

### Session 2026-12-21

- Found while building pull request 1: a new commitment can be sent before its categories and accounts are loaded. It is then not saved, and the page only says "Etwas ist schiefgelaufen". The fault is older than this specification. Decision of the owner: it is repaired as part of this specification.

### Session 2026-12-22

- Found while building pull request 2: a name of an account with more than about 40 letters ends with "…" in the commitment list, and the opened commitment does not show it completely either. FR-003 promised that. A proposal to show it below the list was declined. Decision of the owner: it stays as it is, and FR-003 names the limit.

## Background

Feature 001 says that reading the dashboard on a phone is the main use of the app. Today that is
not possible. Measured on 2026-12-19 with made-up test data (14 commitments in 6 categories, 4
accounts):

| Screen | On a phone, 390 pixels wide |
|---|---|
| Every page | The side navigation takes 208 of 390 pixels, more than the page itself |
| Dashboard | 7 of 7 names in the lists have no width at all. "Ausgaben" and "Verfügbar" are outside the screen |
| Monthly plan | 14 of 14 names have no width at all, and the amounts are cut off |
| Commitments | 14 of 14 names have no width at all. The rhythm, amount and "Bearbeiten" are cut off |
| Transfers | 5 of 5 names are cut off, down to one letter ("M.") |
| Accounts, categories | "Umbenennen" and "Löschen" start outside the screen, and nothing hints at them |
| Edit a commitment | Dates in the amount history are cut off ("1..") |
| New commitment | Dates and "Kein Zielkonto" are cut off in their fields |
| Data management, sign in, register | Nothing is cut off |

It is not only a problem of phones. At 768 pixels, as on a tablet, 9 of 14 names in the commitment
list are cut off, and the "Verfügbar" card on the dashboard and in the plan is cut off. From 1024
pixels on, the layout works.

Eleven end-to-end runs fail because of this
([docs/known-e2e-failures.md](../../docs/known-e2e-failures.md)). They are the last known failures
on `main`.

In this document, a **phone** is a screen of 320 to 767 pixels, a **tablet** 768 to 1023 pixels, and
a **computer** 1024 pixels or wider. Only the width counts, not the device. The app has 12 pages: the nine
after signing in, and sign in, register and confirm the email address.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - I read my month on the phone (Priority: P1)

A user opens the app on the phone and sees at once how much money is left this month. Below it are
the categories and, in the monthly plan, every commitment with its name and amount. Nothing has to
be pushed sideways.

**Why this priority**: This is the main use of the app, and today it shows amounts without names.

**Independent Test**: Open the dashboard and the monthly plan at 320, 360, 390 and 430 pixels with
long names and large amounts, and read every name and every amount.

**Acceptance Scenarios**:

1. **Given** a phone, **When** the dashboard or the plan opens, **Then** the remaining amount, the income and the expenses can be read completely without scrolling sideways.
2. **Given** a phone, **When** the user reads the dashboard or the plan, **Then** every category and commitment shows its name on one line, together with its amount.
3. **Given** a name that does not fit beside its amount, **When** the row is shown, **Then** the name has the line to itself and the amount is on the line below.
4. **Given** a phone, **When** the user changes the month or the view, **Then** the month, both arrows and both views are on the screen, and the scroll position stays.
5. **Given** the dashboard, the plan or the transfers, scrolled down, **When** the user looks at a figure, **Then** the month it belongs to is still on the screen.
6. **Given** a name that ends with "…", **When** the user wants to read it, **Then** one tap shows it completely.

---

### User Story 2 - I get to every page with my thumb (Priority: P1)

A user on a phone reaches every page of the app. The navigation does not take space from the page
while it is not needed.

**Why this priority**: The side navigation is the reason why the pages have no room. Without this
story, the others are not possible.

**Independent Test**: Go from every page to every other page on a phone, by touch, by keyboard and
with a screen reader.

**Acceptance Scenarios**:

1. **Given** a phone or a tablet, **When** a page opens, **Then** its content uses the full width of the screen.
2. **Given** a phone or a tablet, **When** the user opens the navigation, **Then** all seven pages and signing out can be reached, and the current page is marked, not only by colour.
3. **Given** any page after signing in, also scrolled down, **When** the user looks at the top of the screen, **Then** it says which page is open, and the menu button is there.
4. **Given** an open navigation, **When** the user chooses a page, **Then** the page opens and the navigation is closed.
5. **Given** an open navigation, **When** the user closes it without choosing, **Then** the page is as it was, and the keyboard focus is back where it came from.
6. **Given** a new or an opened commitment, **When** the user wants to go back without saving, **Then** one tap leads to the commitment list. An installed app has no back button of a browser.

---

### User Story 3 - I look up and change commitments on the phone (Priority: P2)

A user finds a commitment in the list on the phone, sees what it costs, how often, from which
account and until when it can be cancelled, and opens it with one tap to change it.

**Why this priority**: Feature 001 promises that a commitment can be added on a phone in under 60
seconds (SC-005). That test fails today because the new commitment cannot be seen in the list.

**Independent Test**: Add a commitment on a phone, find it in the list, read everything the list
shows on a computer, open it and change its amount.

**Acceptance Scenarios**:

1. **Given** a phone, **When** the commitment list is shown, **Then** each commitment shows its name on one line, and its amount, rhythm, accounts, notice deadline and description.
2. **Given** a commitment whose deadline is near, **When** the list is shown, **Then** the mark "Frist endet bald" takes no room from the name.
3. **Given** a phone, **When** the list is shown, **Then** each entry shows by a sign that it can be opened, and a tap anywhere on it opens the commitment.
4. **Given** a phone, **When** the user edits a commitment, **Then** all fields, the amount history and the single-month amounts can be read and used completely.

---

### User Story 4 - Everything else works on the phone too (Priority: P3)

A user checks this month's transfers on the phone, and manages accounts, categories and the stored
data.

**Why this priority**: These pages are used less often, but today some of their functions cannot be
found on a phone.

**Independent Test**: Rename and delete an account and a category on a phone, read the transfers of a
month, and find the export.

**Acceptance Scenarios**:

1. **Given** a phone, **When** the transfers are shown, **Then** every line shows its name, source account, share and amount completely, and every destination shows its total.
2. **Given** a phone, **When** accounts or categories are shown, **Then** "Umbenennen" and "Löschen" are visible at every entry without pushing anything sideways.
3. **Given** a phone, **When** a dialog opens, **Then** all of it is reachable, also while the on-screen keyboard is open.

### Edge Cases

- A name of 200 letters, or one long word without a gap: it stays on one line, ends with "…", and does not push anything else out of the screen.
- Very large amounts, up to `-9.999.999,99 €`, are never cut off and never break in the middle.
- The narrowest screen, 320 pixels, which is also what a computer shows at 400 % zoom.
- A phone held sideways: wide, but only about 390 pixels high. The whole navigation stays reachable.
- The window changes its width while the navigation or a dialog is open, for example when a tablet is turned. Nothing typed is lost, and the page never stays covered.
- Text enlarged to 200 % in the browser: nothing overlaps or disappears. Long names may end with "…" earlier.
- The app is installed and runs without the browser's bars, on a phone with rounded corners or a notch.
- Month not loaded yet, month not available offline, no commitments yet: these messages also fit.
- A slow connection while a new commitment is typed: the fields can be filled at once, sending waits until the choices are there (FR-032).
- A shortfall: "Fehlbetrag" and the minus are as visible as on a computer.

## How it will look

Existing colours, typefaces and components are used. The owner was shown sketches of the structure
together with this draft. They do not show the later look.

| Place | On a phone today | Afterwards |
|---|---|---|
| Top bar | Name of the app, user name, "Abmelden" | "☰ Menü" on the left, the name of the open page beside it. It stays at the top while scrolling |
| Navigation | Permanent column on the left | Opens from the menu button: the four main pages, the three settings pages, then the user name and "Abmelden". The open page is marked |
| Page title | In the page, missing in the monthly plan | In the top bar, and not a second time below it |
| New commitment, edit | No way back except the navigation | "‹ Verpflichtungen" above the form |
| Dashboard and plan, top | One row, mostly outside the screen | The month with its arrows across the full width, and the choice of view below it |
| Summary cards | Three side by side, two of them outside the screen | "Verfügbar" large across the full width, "Einnahmen" and "Ausgaben" side by side below it, or below each other when large amounts do not fit |
| Categories and plan rows | Amount without name | Name on the left, amount on the right. If both do not fit, the amount is on the line below |
| Commitment list | Letter icon only | First line: the name. Second line: the rhythm on the left, the amount on the right. Then the accounts, the deadline with its mark, and the description. "›" on the right shows that the entry opens. No icon and no "Bearbeiten" button |
| Accounts, categories | Names, the actions hidden on the right | Name on its own line, the actions below it, with a clear gap between "Umbenennen" and "Löschen" |
| Transfers | One letter of the name | Name on the first line, the rest below it, the amount on the right |

On a tablet, the top bar and navigation work as on a phone. The pages look as on a computer, because
they then have enough room. On a computer, nothing visible changes.

## Requirements *(mandatory)*

### Functional Requirements

**Space and names**

- **FR-001**: From 320 pixels on, no page may need to be scrolled sideways, and nothing inside a page may be cut off or need to be pushed sideways to be read or used. The end of a very long name (FR-003) is the only exception.
- **FR-002**: Names of commitments, categories and accounts, section titles and page titles MUST NOT wrap onto a second line. Only a long name that the user asked to see completely (FR-003) may wrap.
- **FR-003**: From 360 pixels on, a name of up to 30 letters MUST be shown completely. A longer name that does not fit MUST end with "…". Its complete text MUST be available to screen readers, and with one tap or key press on the page that shortens it or on the page that this tap opens. The only exception are the account names in the commitment list: the opened commitment shows them in lists that end after about 40 letters at 390 pixels. They can be read completely on the page "Konten".
- **FR-004**: Amounts MUST always be shown completely and on one line, with sign and currency, up to seven digits before the comma.
- **FR-005**: Marks and percentages MUST NOT shorten a name that would otherwise fit.
- **FR-006**: Descriptions, hints and messages MAY wrap and MUST be shown completely.
- **FR-007**: Everything that a page shows on a computer MUST also be available on a phone. The letter icon in the commitment list is decoration and may be left out.
- **FR-008**: On a phone, no text may be smaller than 13 pixels, apart from the marks of the design system. Text in fields MUST stay at 16 pixels or more, because some phones otherwise zoom into the page.

**Navigation and orientation**

- **FR-009**: Below 1024 pixels, the side navigation MUST NOT take width from the page. It MUST open from a button at the top left that shows the usual three lines and the word "Menü".
- **FR-010**: Below 1024 pixels, the top bar MUST show the name of the open page beside the menu button, with the name that the navigation uses. For a new or an opened commitment it shows that page's own title.
- **FR-011**: Below 1024 pixels, the top bar MUST stay visible while scrolling. It MUST NOT cover an element that has the keyboard focus.
- **FR-012**: On the dashboard, in the plan and on the transfers page, the selected month MUST stay visible on a phone while scrolling. On screens less than 480 pixels high, such as a computer at 400 % zoom, it may scroll away, because it would cover too much of the page.
- **FR-013**: The navigation MUST offer all seven pages and signing out, with the same names and the same order as on a computer, and MUST mark the open page, not only by colour.
- **FR-014**: The navigation MUST be fully usable by touch, by keyboard and with a screen reader. Whether it is open MUST be announced. It MUST close with the Escape key and with the menu button, and the focus MUST return to that button. What it covers MUST NOT be reachable while it is open.
- **FR-015**: Below 1024 pixels, the pages for a new and an opened commitment MUST offer a direct way back to the commitment list.
- **FR-016**: Every page MUST have a title for screen readers, also the monthly plan, which has none today. On a phone a title MUST NOT be visible twice.
- **FR-017**: Below 1024 pixels, the link "Zum Inhalt springen" MUST only take space while it has the keyboard focus.

**Screens**

- **FR-018**: On a phone, the remaining amount MUST be the first figure on the dashboard and in the plan.
- **FR-019**: In the commitment list, name, rhythm and amount MUST be at the same place in every entry, whatever else the entry contains. The mark "Frist endet bald" MUST be beside the deadline.
- **FR-020**: On a phone, tapping anywhere on an entry of the commitment list MUST open that commitment, and a visible sign MUST show this. For keyboard and screen reader the entry MUST be one target that is named after the commitment, not after all its text.
- **FR-021**: On a phone, forms MUST use the full width, and the text in fields and drop-down lists MUST be readable as far as the width allows.
- **FR-022**: Dialogs MUST fit on the screen or scroll inside themselves.
- **FR-023**: Below 1024 pixels, everything that can be tapped MUST be at least 44 by 44 pixels. Between an action that deletes or removes something and its neighbours there MUST be a gap of at least 8 pixels.

**What stays as it is**

- **FR-024**: From 1024 pixels on, no page may look or behave differently than before. The only exceptions are the title for screen readers (FR-016) and the button of a new commitment while its choices are loading (FR-032).
- **FR-025**: Figures, calculations, texts and stored data MUST NOT change. New texts are only allowed where the navigation, the way back and the complete names need them. FR-032 uses texts that the app already has.
- **FR-026**: The design system MUST be used as it is. Where a component of it is missing, it is built in this app from its values.

**New commitment**

- **FR-032**: At every width, a new commitment MUST NOT be sent before its accounts and categories are loaded and shown. Until then, the button "Verpflichtung anlegen" cannot be pressed and says "Wird geladen …". All other fields can be filled in meanwhile, and nothing typed is lost. If loading fails, the button stays unavailable, and the page MUST say so at once: without a connection "Diese Aktion erfordert eine Internetverbindung.", otherwise "Etwas ist schiefgelaufen. Bitte erneut versuchen."

**Checks**

- **FR-027**: Automated tests MUST check FR-001 to FR-005 on every page at 320, 360, 390 and 768 pixels, with names of 30 and of 200 letters and large amounts. Each test MUST first be seen to fail for the right reason.
- **FR-028**: Existing tests MUST NOT be deleted, skipped or weakened. A test that uses the side navigation MUST check the same thing through the new one. The test of feature 006 that limits the height of an entry "until the phone layout is repaired" MUST be replaced by one for the complete text.
- **FR-029**: Every page MUST pass the accessibility scan at phone size, also with the navigation open. A pass by keyboard and one with a screen reader MUST be recorded in the pull request.
- **FR-030**: The list of known end-to-end failures MUST be updated. If one of the eleven runs then fails for another reason, that reason MUST be reported to the owner.
- **FR-031**: Before the pull request, the owner MUST be shown every page at phone, tablet and computer width, before and after, with made-up data.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On 0 of 12 pages something is cut off or must be pushed sideways, at any width from 320 pixels on (today on 8 of the 11 pages measured at 390 pixels).
- **SC-002**: 100 % of the names with up to 30 letters can be read completely at 360 pixels (today 0 % on the dashboard, in the plan and in the commitment list).
- **SC-003**: 0 names and 0 amounts wrap onto a second line.
- **SC-004**: On a phone of 390 by 844 pixels, the remaining amount, the income and the expenses are visible without scrolling.
- **SC-005**: Every page is reached from every other page with at most 2 taps.
- **SC-006**: On 9 of 9 pages after signing in, the name of the open page is visible at every scroll position. On 3 of 3 pages with a month, the month is too.
- **SC-007**: A commitment is added on a phone in under 60 seconds and then found in the list (feature 001, SC-005).
- **SC-008**: 0 of the 11 known end-to-end runs fail, and no run that passes today fails afterwards.
- **SC-009**: At 1280 pixels, screenshots of all 12 pages before and after show no difference.
- **SC-010**: When accounts and categories take 3 seconds to load, 0 commitments are sent before, and the one sent afterwards is saved with the account and category that the form shows.

## Assumptions

**Decisions made for this draft, to be confirmed or changed at approval**

- **Very long names end with "…".** A name cannot always stay on one line and always be complete: up to 200 letters are allowed. The promise is therefore 30 letters, the length of "Berufsunfähigkeitsversicherung".
- **Tablets are included.** The commitment list also cuts names there, and with the new navigation they need no layout of their own.
- **The whole entry opens the commitment on a phone**, instead of a button that takes a quarter of the width.
- **"Verfügbar" moves to the top on a phone**, because it is the answer most people open the app for.
- **The name of the app disappears from the top bar on a phone.** The name of the page is more useful there. The app's name remains on the sign-in page and on the home screen.
- **The menu hides all pages, also the four main ones.** Studies show that hidden navigation is used less than visible navigation. Seven long German names do not fit on a phone without being shortened or pushed sideways. The word "Menü", a fixed place and the name of the open page reduce the disadvantage. Whether the main pages also become visible tabs is a question for the design foundation.
- **The computer layout stays untouched**, so that the change can be checked with screenshots.

**Other assumptions**

- The main direction is upright. A phone held sideways must work, but is not optimised.
- The dashboard still loads within the time promised in feature 001 (SC-006).

**Out of scope**

- The look: a more modern design in the direction of Finanzfluss Copilot, page spacing, forms, dialogs, empty and error messages, for phone and computer. This is the design foundation, a specification of its own. Here everything only has to fit and work. Dialogs that open in the top left corner are an example, and they do so on a computer as well.
- Small targets on a computer: the navigation (38 pixels high), the month arrows (36), "Abmelden" (30) and "Bearbeiten" (28) are below the 44 pixels that the constitution demands (Article IV). This needs a decision of its own, because it changes the computer layout.
- At exactly 1024 pixels, a 30-letter name with the mark "Frist endet bald" is still cut off in the commitment list.
- The month on the transfers page is written as "2026-12" instead of "Dezember 2026", on every screen.
- "Löschen" for accounts and categories and "Entfernen" for amounts act at once, without asking and without a way to undo it, on every screen. A wrong tap is more likely on a phone. FR-023 reduces the risk. Asking first or undoing needs a specification of its own.
- Finding something in a long list. With about 120 commitments, the list is many screens long on a phone. Searching, filtering, folding sections and a "Neue Verpflichtung" button that stays in reach would be new functions.
- The navigation says "Dashboard", the title of the same page "Übersicht". Both are kept.
- New functions for phones, such as swiping between months or notifications, and the native iOS app.
