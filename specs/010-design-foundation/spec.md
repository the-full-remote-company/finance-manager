# Feature Specification: Design Foundation

**Feature Branch**: `010-design-foundation`

**Created**: 2026-12-23

**Status**: Implemented on 2026-12-26 (approved on 2026-12-23). Still open, for the owner: the comparison of the 12 pages with the images (SC-001) and the screen-reader passes of phases 1 to 5, see [verification.md](./verification.md).

**Input**: The owner asked for the design of the finance manager, in the direction of Finanzfluss
Copilot (2026-12-23). Feature 007 left the look to this specification on purpose.

## Clarifications

### Session 2026-12-23

- Q: Where does the navigation sit on a computer, in a light column on the left or in tabs at the top? → A: In a light column on the left.
- Q: Does the view of the next twelve months belong to this feature or to its own specification? → A: To this feature.
- Q: Does this feature also create the shared components and name what the design system has to provide? → A: Yes. The components are built once in this repository. The missing values are listed in [design-system-needs.md](design-system-needs.md) and added to the design system later.
- Q: Does this feature wait for a release of the design system? → A: No. It uses existing values of 1.2.5 in the meantime. The design system changes follow later, and this repository is then adjusted to them.

## Background

All 12 pages work, but only four of them were ever designed (feature 003). Seen on 2026-12-23 in the
running app with made-up data, 1280 and 390 pixels wide:

| Place | Today |
|---|---|
| Edit a commitment, transfers, accounts, data management | Headings, fields and lists follow each other without distance or grouping |
| Sign in | Fields and button run across the full width of a computer screen, without the name of the app |
| Every page on a computer | The link "Zum Inhalt springen" always takes a line above the top bar |
| Overview | The navigation calls it "Dashboard", the page "Übersicht" |
| Overview and plan | "Ausgaben" at the top includes the reserves (2.193,37 €), the total of the list below does not (1.643,37 €) |
| Transfers | The month is written "2026-12", on the other pages "Dezember 2026" |
| Commitment list | The letter icon repeats the first letter of the heading above it in every row |
| Section titles, labels, percentages | 11 pixels, partly in capitals |
| Fields | The border has a contrast of 1.28:1 to white. Article IV requires 3:1 |

What Finanzfluss Copilot does differently, from its public help pages (seen on 2026-12-23): white
cards without borders on a lightly tinted ground, large sentence-case headings, one strong blue used
sparingly, icons in the navigation, and a picture of the figures before the lists. The app takes over
these principles, not its logo, typeface, colours or pictures.

A **phone**, **tablet** and **computer** are defined as in feature 007: 320 to 767, 768 to 1023, and
1024 pixels or wider.

## How it will look

The images show the proposal with made-up figures. They bind in structure, hierarchy and character.
Exact distances are decided in the plan.

| Page | Computer | Phone |
|---|---|---|
| Overview | [overview](preview/overview.png) | [phone-overview](preview/phone-overview.png) |
| Monthly plan | [plan](preview/plan.png) | Cards as on the computer, order as today |
| Commitments | [commitments](preview/commitments.png) | [phone-commitments](preview/phone-commitments.png) |
| Edit a commitment | [commitment-edit](preview/commitment-edit.png) | [phone-commitment-edit](preview/phone-commitment-edit.png) |
| Transfers | [transfers](preview/transfers.png) | [phone-transfers](preview/phone-transfers.png) |
| Accounts | [accounts](preview/accounts.png) | Actions below the name, as today |
| Sign in | [sign-in](preview/sign-in.png) | The same card, full width |

Not drawn, because they follow a drawn page: new commitment (edit), categories (accounts), data
management (cards like accounts), register and confirm (sign in), dialogs (cards).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - I understand my month at a glance (Priority: P1)

A user opens the overview or the plan and sees first how much is left, and in one bar how the income
is divided into expenses, reserves and the rest. Below it, the largest categories come first.

**Why this priority**: This is the main use of the app and the page that shapes the impression of it.

**Independent Test**: Open the overview with a surplus, with exactly zero and with a shortfall, and
compare every figure with the figures shown before the change.

**Acceptance Scenarios**:

1. **Given** a month with a surplus, **When** the overview opens, **Then** the available amount is the largest figure on the page, and income, expenses, reserves and the rest are named with their amounts.
2. **Given** a month with a shortfall, **When** the overview opens, **Then** it says "Fehlbetrag" with a minus, and the bar does not suggest that something is left.
3. **Given** several categories, **When** the overview or the plan is shown, **Then** they are ordered by amount, the largest first, and the order is the same after reloading.

---

### User Story 2 - Every page belongs to the same app (Priority: P1)

A user moves between all pages and finds titles, cards, rows, fields and buttons built the same way.

**Why this priority**: The unfinished pages are the most visible weakness, and later features need
parts they can reuse.

**Independent Test**: Go through all 12 pages at 390, 768 and 1280 pixels and compare them with the
images and the requirements.

**Acceptance Scenarios**:

1. **Given** any page after signing in, **When** it opens, **Then** its content stands in cards with a title, with visible distance between groups.
2. **Given** a commitment, **When** it is opened on a computer, **Then** its fields are grouped, and the amount history and single-month amounts stand beside them.
3. **Given** the sign-in page on a computer, **When** it opens, **Then** the form is a card of limited width below the name of the app.

---

### User Story 3 - I see expensive months coming (Priority: P2)

A user sees on the overview what the next twelve months cost compared with the income, and which
month is the most expensive one, for example because a yearly insurance is due.

**Why this priority**: Planning ahead is the purpose of the app, but today a user has to open twelve
months one after the other. The page is useful without it, so it comes after the summary.

**Independent Test**: With monthly, quarterly and yearly commitments, compare each of the twelve
amounts with the summary of that month, in both views.

**Acceptance Scenarios**:

1. **Given** commitments with different rhythms, **When** the overview opens, **Then** it shows twelve bars from the current month on, a line for the income, and names the most expensive month with its amount.
2. **Given** the view "Geglättet", **When** the user switches to it, **Then** the twelve months show the smoothed amounts too.
3. **Given** a month whose expenses and reserves exceed its income, **When** the twelve months are shown, **Then** it is marked by more than colour, and the list says "Fehlbetrag".
4. **Given** a screen reader or a phone, **When** the user opens the list, **Then** it gives income, expenses with reserves, and the rest for all twelve months.

---

### User Story 4 - I find my way without reading every word (Priority: P2)

A user recognises the pages in the navigation by icon and name, and sees which one is open.

**Why this priority**: The navigation works today. This makes it quicker and calmer.

**Independent Test**: Reach every page by mouse, touch, keyboard and screen reader.

**Acceptance Scenarios**:

1. **Given** any page, **When** the user looks at the navigation, **Then** the open page is marked by more than colour, and every entry has an icon and its name.
2. **Given** a computer and the keyboard, **When** the first key press moves the focus, **Then** "Zum Inhalt springen" appears, and it takes no space before.

### User Story 5 - The next page is built from the same parts (Priority: P2)

Whoever builds the next feature finds cards, titles, rows, groups of fields, icons and the month
selection as finished parts and does not design them again.

**Why this priority**: Without it, this would be a new look for 12 pages and not a foundation. Users
notice it only later, because pages stay alike.

**Independent Test**: Search the pages for a part that is drawn in more than one way, and compare the
parts with the list in `PROMOTE.md`.

**Acceptance Scenarios**:

1. **Given** any two pages with the same kind of part, **When** they are compared, **Then** both use the same shared component.
2. **Given** a value that the design system lacks today, **When** a later release provides it, **Then** one place in this repository changes and all pages follow.

### Edge Cases

- Expenses and reserves above the income, income of zero, or a month without any commitment: the bar never exceeds its width, and the figures stay correct in words.
- A share too small to be seen in the bar: its amount is still written beside it.
- Names of 200 letters and amounts up to `-9.999.999,99 €`: the rules of feature 007 still apply.
- No commitments, or none with an amount in the twelve months: the card says so instead of showing an empty chart.
- One month far more expensive than the others, up to the largest possible amount: all bars stay in the card and in proportion.
- Text enlarged to 200 %, 400 % zoom, forced colours and reduced motion set in the system.
- Two categories with the same amount: ordered by name.
- Offline, loading, empty and error messages: they get the new look too, with unchanged meaning.

## Requirements *(mandatory)*

### Functional Requirements

**Character**

- **FR-001**: Content MUST stand in white cards on a lightly tinted ground. Cards are set apart by a soft shadow instead of a border, and MUST remain recognisable in forced colours.
- **FR-002**: The strong accent colour MUST only mark the main action, the open page, links and the bars. The top bar becomes light.
- **FR-003**: Page and section titles MUST be written in normal upper and lower case and MUST differ clearly in size from each other and from the text.
- **FR-004**: No text may be smaller than 13 pixels at any width, apart from the marks of the design system.
- **FR-005**: Icons MUST accompany words, never replace them. The only exceptions are the two month arrows, which have a name for screen readers. The letter icon in the commitment list is removed.

**Navigation**

- **FR-006**: On a computer, the navigation MUST be a light column on the left that always shows all seven pages, the user and signing out.
- **FR-007**: Below 1024 pixels, the menu button, the name of the open page and the panel stay as decided in feature 007, in the new look.
- **FR-008**: The first page MUST be called "Übersicht" everywhere.
- **FR-009**: "Zum Inhalt springen" MUST only take space while it has the focus, at every width.

**Pages**

- **FR-010**: The overview and the plan MUST start with one summary: the available amount as the largest figure, a bar of the income, and the amounts for income, expenses, reserves and the rest. Expenses and reserves MUST be separate, so that "Ausgaben" means the same everywhere on the page.
- **FR-011**: With a shortfall, the summary MUST say so in words and with the sign, and the bar MUST show expenses and reserves only.
- **FR-012**: Categories on the overview and in the plan MUST be ordered by amount, the largest first, and commitments within a category in the plan likewise. Equal amounts are ordered by name.
- **FR-013**: Below the summary, the overview MUST show the next twelve months, as described in FR-024 to FR-030.
- **FR-014**: The month MUST be written and operated the same way on the overview, the plan and the transfers.
- **FR-015**: The fields of a commitment MUST be grouped into "Grunddaten", "Zahlung" and "Vertrag". On a computer, the amount history and the single-month amounts stand beside them.
- **FR-016**: Sign in, register and confirm MUST show the name of the app and a card of limited width.
- **FR-017**: Actions that delete or remove something MUST look different from other actions, not only by colour: their word names what they do, as today.

**The next twelve months**

- **FR-024**: The chart MUST show the current month and the eleven after it, which are the last months the app plans. Choosing another month above does not move it. The chosen month is highlighted if it is among the twelve.
- **FR-025**: Each bar MUST show expenses and reserves together, in the chosen view, "Kassenwirksam" or "Geglättet". A line MUST show the income, month by month if it changes.
- **FR-026**: Every amount MUST be calculated by the same rules as the summary of that month and MUST be equal to it to the cent. The bars may show whole euros.
- **FR-027**: A sentence MUST name the most expensive month with its exact amount. With equal amounts it names the first one. If all twelve are equal, there is no sentence.
- **FR-028**: "Als Liste zeigen" MUST open a list of the twelve months with income, expenses with reserves, and the rest. A month with a shortfall says "Fehlbetrag" there and has a mark in the chart that does not depend on colour.
- **FR-029**: On a computer every bar shows its amount. On a phone only the highlighted and the most expensive month do, and only the latter if both would overlap. The chart itself is not operated: the month is changed with the arrows, because bars on a phone are narrower than 44 pixels.
- **FR-030**: While the twelve months are loading, cannot be loaded, or are not available offline, the rest of the overview MUST work, and the card says so. Once loaded, they MUST be readable offline like the overview. After a change of a commitment they MUST NOT show old amounts.

**Floor**

- **FR-018**: Every page MUST meet Article IV: 4.5:1 for text, 3:1 for large text and for the borders of fields and buttons, targets of at least 44 by 44 pixels at every width.
- **FR-019**: No information may exist only in a bar or in a colour.
- **FR-020**: Only values of the design system may be used (Article V). Gain and loss colours keep their reserved meaning.
- **FR-021**: All requirements of feature 007 for phone and tablet stay valid, except where FR-005 to FR-010 change the look.

**Shared components and design system**

- **FR-031**: Every part that appears on more than one page MUST exist once as a shared component: card with title and total, page title with actions, list row, group of fields, month selection, choice of view, summary with its bar, icon, and message for empty, loading, offline and error. The navigation exists once in the app shell. The chart of the twelve months is a component too, although only one page uses it.
- **FR-032**: Shared components MUST be tested on their own, including keyboard use, text enlarged to 200 % and forced colours. Existing ones (`Name`, `Amount`, `AmountField`, `Table`, `Modal`, `Select`, `DatePicker`) are adapted and not built a second time.
- **FR-033**: `PROMOTE.md` MUST list every shared component with its uses, in the same commit that changes them. None is moved to the design system now: that needs three products, and today it is one.
- **FR-034**: This feature stays on `@tfrc/product` 1.2.5. Each value that is missing there MUST be replaced as described in [design-system-needs.md](design-system-needs.md), only with existing values and without a new colour. Each replacement MUST have a name of its own and be defined in exactly one place.
- **FR-035**: `PROMOTE.md` MUST list every replacement with the need it stands for, so that it can be removed once a release provides the value.

**What stays as it is**

- **FR-022**: Existing amounts, calculation rules, stored data and what a user can do MUST NOT change. Only the order (FR-012), the split of the summary (FR-010), the names in FR-008 and FR-015 and the twelve months (FR-013) change what is read.
- **FR-023**: Existing tests MUST NOT be deleted, skipped or weakened. A test that describes the old look is changed to describe the new one, and the pull request names it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 12 pages match the images and requirements at 390, 768 and 1280 pixels, confirmed by the owner.
- **SC-002**: 0 texts below 13 pixels, apart from the marks of the design system.
- **SC-003**: 0 borders of fields and buttons below 3:1 (today 1.28:1 for fields), and 0 serious or critical findings of the accessibility scan.
- **SC-004**: For the same data, every amount shown before the change is shown afterwards with the same value, except that the combined 2.193,37 € appears as its two parts.
- **SC-005**: In both views, 12 of 12 amounts of the chart and the list equal the summary of their month.
- **SC-006**: No page scrolls sideways from 320 pixels on.
- **SC-007**: 0 parts named in FR-031 exist in more than one version, and every replacement from FR-034 is defined in exactly 1 place.
- **SC-008**: All checks of the repository pass, with no new exception.

## Assumptions

**Proposed decisions, confirmed by the owner's approval**

- **Light look only.** The design system has no dark values, and Article V forbids inventing them here. A dark look starts there and gets its own specification.
- **Typefaces stay** (Bricolage Grotesque and IBM Plex Sans), and so does the indigo. They belong to the design system.
- **A bar instead of a ring chart.** The categories differ too much in size for a ring to be readable, and the design system has no colours for categories.
- **The fixed order is part of this feature** (FR-012), because sorted bars need it. This also settles that rows of the plan have no fixed order today.
- **Five small pull requests**: the shared parts and navigation, then summary and plan, then the twelve months, then commitments and transfers, then settings and sign in.

**Out of scope**

- New functions other than the twelve months, a dark look, choosing or moving cards, colours or icons per category.
- The work in the design system's own repository. It follows that repository's rules. This feature only names what is needed.
- Changing over to a later release of the design system and removing the replacements. This is a feature of its own after that release.
- Moving components to the design system.

**Dependencies**

- The open update of Next.js, tRPC and other packages is merged before the implementation starts.
