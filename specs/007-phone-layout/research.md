# Research: Phone Layout

Techniques marked "tried" were tested on 2026-12-19 in the built app with Chromium and made-up data.

## R1. One page for all widths

- **Decision**: The same markup for every width, arranged by width queries in `globals.css`.
- **Rationale**: The server does not know the width. Two versions would be announced twice, tested twice and drift apart.
- **Alternatives**: Separate phone components chosen by script: the page would jump after loading. A separate address for phones: two apps.

## R2. Two widths at which the structure changes

- **Decision**: `64rem` (1024 pixels) for navigation and top bar, `48rem` (768) for the content. Written as `@media (width < 64rem)`. Inside a row, no further fixed widths: what does not fit moves to the next line by itself (R6).
- **Rationale**: These are the limits in the spec. In `rem`, they also follow a larger text size set in the browser. Rules only exist below the limit, so the computer layout cannot change by accident.
- **Alternatives**: Container queries per component: useful when the same component appears in places of different width, which is not the case here.

## R3. The existing navigation becomes the menu

- **Decision**: The side navigation stays one element. Below 1024 pixels it is hidden and opens as a panel below the top bar. The menu button carries `aria-expanded` and `aria-controls`. While open, the content is `inert` and the page behind does not scroll.
- **Rationale**: This is the W3C pattern for navigation that opens ("disclosure"). The button stays reachable, so it can also close the menu. `inert` fulfils "what it covers must not be reachable".
- **Alternatives**: A modal `<dialog>`: makes the top bar unreachable too, so a second close button would be needed. The ARIA role `menu`: meant for application menus, changes how the keyboard works.

## R4. Open or closed

- **Decision**: The shell stores the address at which the menu was opened. The menu is open only while that is the current address. It also closes when the window becomes 1024 pixels wide or more.
- **Rationale**: Choosing a page and the browser's back button then close it without further code. Without the second rule, the content would stay `inert` after turning a tablet.

## R5. Name of the page in the top bar

- **Decision**: `lib/pages.ts` holds one list of pages. Navigation and top bar both use it. New and opened commitments use their own title. Below 1024 pixels, the page's `<h1>` is only for screen readers.
- **Rationale**: One list cannot contradict itself. The heading stays where screen readers expect it.
- **Found**: The monthly plan has no `<h1>`. Its text exists (`plan.title`) and is not used. It becomes a heading for screen readers at every width.

## R6. Rows that rearrange themselves

- **Decision**: Category, plan and transfer rows are flexible rows that wrap. The name keeps its natural width. If name and amount do not fit together, the amount moves to the next line and stays on the right. The name is shortened only when it is alone on its line and still too long.
- **Rationale**: Follows the real length of name and amount, at every width and text size.
- **Tried**: Amounts of `-9.999.999,99 €` do not fit into two summary cards side by side at 360 pixels (180 pixels needed, 116 there). The cards therefore wrap in the same way.

## R7. Commitment entry without a second version

- **Decision**: Below 768 pixels, the wrappers around name, mark and details get `display: contents`, so all parts lie in one grid: name; rhythm and amount; accounts; deadline and mark; description. The deadline gets a class of its own.
- **Tried**: The mark stands beside the deadline, nothing is wider than the screen.

## R8. The whole entry can be tapped

- **Decision**: The existing link "Bearbeiten" is stretched over the entry below 768 pixels and shows "›". A part of its text that is only present there names the commitment ("Miete bearbeiten").
- **Rationale**: One link, no script, no link around other content. On a computer, the link keeps its look and its name (FR-024).
- **Tried**: A tap on the left edge of an entry opens it.

## R9. Reading a shortened name completely

- **Decision**: A component `Name` in `packages/ui`. It is plain text as long as the name fits. If the name is cut off and the width is below 1024 pixels, it becomes a button with `aria-expanded` that shows the name completely, over several lines, and back. In the commitment list the entry itself opens the commitment. There, names longer than 30 letters stand completely above the form, because the field is too short for them.
- **Rationale**: No extra stops for the keyboard at names that fit. The `title` hint of today does not exist on a touch screen.
- **Alternatives**: Names as links to the commitment: a new function. Always a button: up to 120 useless stops.

## R10. Month and top bar stay visible

- **Decision**: Both use `position: sticky`. For that, `.app-content` no longer scrolls by itself below 1024 pixels, and `.dash-header` gets `display: contents` below 768. The month row only stays when the screen is at least `30rem` (480 pixels) high. `scroll-padding-top` keeps focused elements from being covered.
- **Rationale**: No script. The arrows stay in reach, so the month can be changed anywhere on the page. Bar and month together take 108 pixels, too much for a window 256 pixels high (400 % zoom).
- **Tried**: The month stays below the bar. With a tap, the scroll position stays. Playwright's `click()` scrolls on its own before it clicks, so the tests must use a real tap.

## R11. Tables of accounts and categories

- **Decision**: The shared `Table` stays a table. Below 768 pixels, its rows are stacked. It gets explicit table roles.
- **Rationale**: Some browsers drop the meaning of a table when its display changes.
- **Tried**: Chromium keeps the roles even without them. Safari and Firefox are not tested, so the roles are written out.
- **Effect**: Two checks in `table.test.tsx` look for the exact text `<table>`. They must accept attributes, and the one for the empty table must still fail if a table appears.

## R12. Text and target sizes

- **Decision**: Below 768 pixels, the app's own small texts use `--step-sm` (13 pixels) instead of `--step-xs` (11). Below 1024, the app's own controls and the view switch get `--touch-min`.
- **Rationale**: Both are values of the design system. They are used in other places, not redefined.

## R13. Proof

- **Decision**: One helper that looks on a page for anything wider than its place, wrapped names and amounts, and small targets. One workspace with names of 30 and 200 letters and large amounts, created once per run through the API. For the computer layout, Playwright's image comparison, with the time of loading masked.
- **Rationale**: The existing test "no horizontal scrolling on a phone" passes today, although everything is cut off: it only looks at the page as a whole and uses short names.
- **Alternatives**: Permanent image comparison in CI: breaks with every wanted change, and the design foundation will change everything.

## R14. A new commitment waits for its choices

- **Decision**: The page remembers whether accounts and categories are loading, loaded or failed. Until they are loaded, the button is `disabled` and shows `common.loading`. A failure shows the existing error text at once.
- **Rationale**: The fields stay usable, so nobody waits on a slow connection. `disabled` also stops sending with the Enter key.
- **Cause**: Today the form is sent with an empty category. Measured under load: 22 of 160 test runs with the app of `main`, 30 of 160 with this branch.
- **Alternatives**: Show the page only when everything is loaded, as for an existing commitment: an empty page on a slow connection. Send later by itself: it would save a category that the user has not seen. Repair only the test: the fault would stay.
- **Left out**: Someone without any category or account still gets the same unhelpful message. That needs a new text and a decision about the way to "Kategorien" and "Konten".

## R15. Long account names of an opened commitment (owner, 2026-12-22)

- **Decision**: Nothing is added. FR-003 names the limit.
- **Rationale**: Only names above about 40 letters are affected, and they can be read completely under "Konten".
- **Measured**: At 390 pixels, a list shows about 40 letters. Names of up to 30 letters are complete at 360 pixels.
- **Alternatives**: Show the chosen name completely below its list if it has more than 30 letters, as for the name of the commitment (R9): declined by the owner. A list built by this app: more code, and the keyboard and screen reader support of the browser would be lost.
- **The category** is not affected. Its complete name can already be opened in the commitment list, as the title of its section.
