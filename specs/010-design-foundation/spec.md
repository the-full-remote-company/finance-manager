# Feature Specification: Design Foundation

**Feature Branch**: `010-design-foundation`

**Created**: 2026-12-23

**Status**: Draft, waiting for the owner's approval

**Input**: The owner asked for the design of the finance manager, in the direction of Finanzfluss
Copilot (2026-12-23). Feature 007 left the look to this specification on purpose.

## Clarifications

### Session 2026-12-23

- Q: Where does the navigation sit on a computer, in a light column on the left or in tabs at the top? → A: In a light column on the left.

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

Alternative for the open question in FR-013: [a view of twelve months](preview/option-year.png).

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

### User Story 3 - I find my way without reading every word (Priority: P2)

A user recognises the pages in the navigation by icon and name, and sees which one is open.

**Why this priority**: The navigation works today. This makes it quicker and calmer.

**Independent Test**: Reach every page by mouse, touch, keyboard and screen reader.

**Acceptance Scenarios**:

1. **Given** any page, **When** the user looks at the navigation, **Then** the open page is marked by more than colour, and every entry has an icon and its name.
2. **Given** a computer and the keyboard, **When** the first key press moves the focus, **Then** "Zum Inhalt springen" appears, and it takes no space before.

### Edge Cases

- Expenses and reserves above the income, income of zero, or a month without any commitment: the bar never exceeds its width, and the figures stay correct in words.
- A share too small to be seen in the bar: its amount is still written beside it.
- Names of 200 letters and amounts up to `-9.999.999,99 €`: the rules of feature 007 still apply.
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
- **FR-013**: The overview MUST [NEEDS CLARIFICATION: stay without the view of twelve months, which gets its own specification next (recommended), or contain it from the start?]
- **FR-014**: The month MUST be written and operated the same way on the overview, the plan and the transfers.
- **FR-015**: The fields of a commitment MUST be grouped into "Grunddaten", "Zahlung" and "Vertrag". On a computer, the amount history and the single-month amounts stand beside them.
- **FR-016**: Sign in, register and confirm MUST show the name of the app and a card of limited width.
- **FR-017**: Actions that delete or remove something MUST look different from other actions, not only by colour: their word names what they do, as today.

**Floor**

- **FR-018**: Every page MUST meet Article IV: 4.5:1 for text, 3:1 for large text and for the borders of fields and buttons, targets of at least 44 by 44 pixels at every width.
- **FR-019**: No information may exist only in the bar or in a colour.
- **FR-020**: Only values of the design system may be used (Article V). Where one is missing, it is derived from an existing value and recorded in `PROMOTE.md`. Gain and loss colours keep their reserved meaning.
- **FR-021**: All requirements of feature 007 for phone and tablet stay valid, except where FR-005 to FR-010 change the look.

**What stays as it is**

- **FR-022**: Amounts, calculations, stored data and what a user can do MUST NOT change. Only the order (FR-012), the split of the summary (FR-010) and the names in FR-008 and FR-015 change what is read.
- **FR-023**: Existing tests MUST NOT be deleted, skipped or weakened. A test that describes the old look is changed to describe the new one, and the pull request names it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 12 pages match the images and requirements at 390, 768 and 1280 pixels, confirmed by the owner.
- **SC-002**: 0 texts below 13 pixels, apart from the marks of the design system.
- **SC-003**: 0 borders of fields and buttons below 3:1 (today 1.28:1 for fields), and 0 serious or critical findings of the accessibility scan.
- **SC-004**: For the same data, every amount shown before the change is shown afterwards with the same value, except that the combined 2.193,37 € appears as its two parts.
- **SC-005**: No page scrolls sideways from 320 pixels on.
- **SC-006**: All checks of the repository pass, with no new exception.

## Assumptions

**Proposed decisions, confirmed by the owner's approval**

- **Light look only.** The design system has no dark values, and Article V forbids inventing them here. A dark look starts there and gets its own specification.
- **Typefaces stay** (Bricolage Grotesque and IBM Plex Sans), and so does the indigo. They belong to the design system.
- **A bar instead of a ring chart.** The categories differ too much in size for a ring to be readable, and the design system has no colours for categories.
- **The fixed order is part of this feature** (FR-012), because sorted bars need it. This also settles that rows of the plan have no fixed order today.
- **Three or four small pull requests**: the shared parts and navigation, then overview and plan, then commitments and transfers, then settings and sign in.

**Out of scope**

- New functions, a dark look, choosing or moving cards, colours or icons per category.
- Changes in the design system itself.

**Dependencies**

- The open update of Next.js, tRPC and other packages is merged before the implementation starts.
