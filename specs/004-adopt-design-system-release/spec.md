# Feature Specification: Adopt the Current Design System Release

**Feature Branch**: `004-adopt-design-system-release`

**Created**: 2026-12-17

**Status**: Implemented on 2026-12-18 (approved on 2026-12-18)

**Input**: User description: "Update finance-manager to the new @tfrc design-system releases and make it comply with, and stay compliant with, Article V: adopt the upstream changes that came out of the design-system briefing (and anything further that was released), based on the findings C1–C12 of the finance-manager briefing."

## Background

The company design system was improved after a review of this app and released on
2026-12-17 (`@tfrc/product` 1.2.5 with `@tfrc/foundation` 1.2.3). This app still uses
1.1.0. Measured on 2026-12-17, before any change, and checked again against `main` after
feature 006. The two counts of the design system's checker were not
measured again; the top bar they refer to has not changed since.

| What | Today |
|---|---|
| Violations reported by the design system's own checker | 6 (all raw colours in the top bar) |
| Warnings from the same checker, announced as errors in the next major release | 1 (the top bar's background) |
| Does that checker run in our pull requests? | No. The step looks for a package that does not exist, prints a message and passes |
| Findings of our own style check | 77, all in the app's main style file, of which 6 are the same raw colours. Since feature 006 it is a check of its own, and the only other red check on `main` besides the end-to-end check |
| End-to-end runs that fail because of text contrast | 30 (15 tests, most at both sizes), listed in `docs/known-e2e-failures.md` |
| Contrast of muted text | 2.5:1 to 3.0:1, where 4.5:1 is required |
| Contrast of the user name in the top bar | 4.0:1, where 4.5:1 is required |
| Company typefaces | Named in the styles, never loaded, so users see a fallback |

Two points need particular attention:

- **The constitution asks for a command that upstream now calls unsafe.** Article V
  requires `npx tfrc-verify`. The design system withdrew that instruction
  (its ADR 0012): when the tool is not installed, the command downloads whatever
  public package carries that name, and the company does not own the name. Our
  pull request check would do exactly that as soon as a stranger registers it.
- **The release does not fix contrast.** Upstream has planned that work as its
  "Release 4", without a date. This app breaks Article IV today and cannot wait for it.

## What the user will see

This feature changes the look of the app on purpose in these ways, and in no other:

- Secondary text (labels above figures, account names below a commitment, the rhythm of
  a payment, dates and descriptions in the commitment list) becomes darker, so it is
  easier to read. The difference between primary and secondary text becomes smaller.
- The user name in the dark top bar becomes brighter, for the same reason.
- Headings, body text and figures appear in the company's typefaces instead of the
  browser's fallback.
- Drop-down lists and multi-line fields get the same border, background, corners and
  height as the text fields next to them.
- The words "Ausgabe" and "Einnahme" no longer appear before amounts on screen, and
  table captions meant for screen readers disappear from view. Screen readers still read
  them.
- The top bar keeps its colours. They come from the design system instead of being
  written into the app.

The layout on a phone does not change here (see "Out of scope").

## Clarifications

### Session 2026-12-18

- Q: When should this app be added to the design system's list of consumers and report the two open problems upstream? → A: Only once this repository is public. During this feature, both are recorded in this app's tracking file; nothing is changed in the design system's repository.
- Q: How should the before-and-after comparison of every screen be done and kept? → A: Once, before the pull request: screenshots of each screen at a phone and a computer width, before and after, with made-up test data, shown to the owner side by side. The owner judges; only the problems found are written down. No images are committed and no permanent screenshot tests are added.
- Q: When the company typefaces make a text wider and it no longer fits on its line, what is acceptable? → A: No wrapping onto a second line and nothing cut off. At computer width, every text that fits on one line today still fits after this feature. How the app works on a phone (structure of larger components, more breakpoints) is designed in the phone layout specification, not here.
- Q: How should the 46 findings of the class-name rule be resolved (asked at the plan step)? → A: The rule follows the design system's naming: blocks in kebab-case with an optional `__element` and `--modifier`, as in `row__main` and `btn--primary`. It stays switched on for every style file. The app's classes keep their names.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A style that breaks the design system is caught before merge (Priority: P1)

A maintainer or an agent opens a pull request that contains a raw colour, a second
design dialect, a loose version or an internal design-system value. The pull request
shows a failed check that names the file, the line and the rule. Today the same pull
request passes.

**Why this priority**: Everything else in this feature decays without it. The app
collected six violations while its design-system check was green.

**Independent Test**: Open a trial pull request with one raw colour and see it fail;
remove the colour and see the design-system check pass.

**Acceptance Scenarios**:

1. **Given** the app on the current design system release, **When** the design system's checker runs on the whole repository, **Then** it reports no violation and no warning.
2. **Given** a pull request that adds a raw colour to a style, **When** its checks run, **Then** the design-system check fails and names the file and line.
3. **Given** a pull request with an unrelated failure in another check, **When** its checks run, **Then** the design-system check and the style check still run and report their own result.
4. **Given** an environment in which the design system is not installed, **When** the check is started, **Then** it fails and downloads nothing.
5. **Given** a design system release that renames or removes a class this app uses, **When** the app is updated to it, **Then** a test fails and names the class.

---

### User Story 2 - Every text in the app is readable (Priority: P1)

A person with reduced vision, or anyone using a phone in sunlight, can read secondary
information: account names below a commitment, labels above figures, the rhythm of a
payment, and their own name in the top bar.

**Why this priority**: Article IV is a legal floor, and the app is below it now. The
automated accessibility scan already reports it, and it is one reason `main` is red.

**Independent Test**: Run the existing accessibility scans on every screen that has one,
in the mobile and the desktop layout, and find no contrast violation. The 30 runs that
`docs/known-e2e-failures.md` lists for text contrast pass.

**Acceptance Scenarios**:

1. **Given** any signed-in screen with data, **When** the accessibility scan runs, **Then** it reports no serious or critical contrast violation.
2. **Given** secondary text on white, grey, green-tinted or red-tinted backgrounds, **When** its contrast is measured, **Then** it is at least 4.5:1 on each of them.
3. **Given** a later design system release that corrects the muted colour, **When** a maintainer reads the tracking file, **Then** they find which places were changed for this reason and can decide whether to change them back.

---

### User Story 3 - The app looks like the design (Priority: P2)

A user sees the company's typefaces instead of a fallback, and drop-down lists and
multi-line fields look like the other form fields. A designer who draws a screen with
the design system gets the same result in the running app.

**Why this priority**: Visible quality, but nothing is broken or unreadable without it.

**Independent Test**: Compare each screen before and after with the design system's own
examples.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** a page has loaded, **Then** headings, body text and code-style text use the three typefaces the design system names.
2. **Given** any page, **When** its network traffic is inspected, **Then** no typeface is requested from a third party.
3. **Given** a slow connection, **When** the typefaces have not arrived yet, **Then** the text is already readable in a fallback.
4. **Given** a user who is offline after an earlier visit, **When** they open a page that works offline, **Then** it shows the same typefaces.
5. **Given** a form with a text field, a drop-down list and a multi-line field, **When** it is displayed, **Then** all three share the same border, background, corner and minimum height, and text in the multi-line field does not touch its border.
6. **Given** a label that is meant for screen readers only, such as the word "Ausgabe" before an amount, **When** the page is displayed, **Then** it is not visible but is still announced.
7. **Given** a screen element that this specification does not name, **When** it is compared before and after, **Then** it looks the same, apart from the typeface.

---

### User Story 4 - The records tell the truth (Priority: P3)

A maintainer or an agent who starts work in this repository finds the binding rules
without being told, and finds tracking files that match reality.

**Why this priority**: It prevents the next drift, but has no effect on users.

**Independent Test**: Give a new agent session a small styling task without further
instructions. It names the constitution and the specification-first rule before it
changes anything.

**Acceptance Scenarios**:

1. **Given** the promotion tracking file, **When** a maintainer reads it, **Then** each component shows its use count, the upstream decision, the date and the reason.
2. **Given** the constitution, **When** it describes how to run the design system's checker, **Then** it describes the safe way, and a decision record explains the change.
3. **Given** a new agent session, **When** it reads the repository's entry instructions, **Then** it finds the constitution, the workflow and the current feature.
4. **Given** the tracking file, **When** a maintainer reads it, **Then** they find the two open upstream topics and the registration in the design system's list of consumers, each marked as due once this repository is public.

### Edge Cases

- The package manager may skip a release that is less than a day old and install the previous one without saying so. The installed version must be checked, not assumed.
- The design system's base styles moved to a lower priority level. An app style that had no effect before may take effect after the update. The before/after comparison must look for this.
- With "reduced motion" switched on, the design system's rule now also wins over this app's own animation times. This is intended.
- The new multi-line field style has no vertical inner spacing, so text would touch the upper border. The app has to add it, and the tracking file records it as an upstream topic (FR-023).
- Longer words in the new typefaces may wrap or be cut off, for example German category names in narrow columns. At computer width this is not acceptable (FR-027). On a phone, names are already invisible today; that is solved by the phone layout specification.
- The class `row__d` is used on one screen but defined nowhere. It must be given a meaning or removed.

## Requirements *(mandatory)*

### Functional Requirements

**Adoption**

- **FR-001**: The app MUST use the design system release named in the background section, pinned exactly in every part of the repository that declares it. The same version MUST be the one actually installed.
- **FR-002**: The app MUST contain no raw colour. The top bar MUST take its colours from the values the release added for this purpose, and its background from the finance theme.
- **FR-003**: The app MUST NOT reference internal design-system values that the checker warns about.
- **FR-004**: The app's own styles MUST take priority over design-system components, and utility styles over both, in the order the design system prescribes.
- **FR-005**: Exceptions that silence the checker MUST NOT be used in this feature.

**Checks**

- **FR-006**: Every pull request MUST run the design system's own checker on the whole repository. A violation MUST fail the pull request's check.
- **FR-007**: The checker MUST run only from the installed design system. If it is missing, the check MUST fail and MUST NOT download a substitute.
- **FR-008**: A warning from the checker MUST also fail the check, so that the next major release brings no surprise.
- **FR-009**: The style check and the design-system check MUST report their own results even when an unrelated check fails. *Done by feature 006 (its fourth pull request): both are checks of their own.*
- **FR-010**: All 77 existing findings of the style check MUST be resolved. No rule may be removed or switched off, for the whole code or for a place in it. One rule changes, by the owner's decision at the plan step: the class-name rule follows the design system's naming (kebab-case blocks with an optional `__element` and `--modifier`) instead of plain kebab-case. No other rule may be loosened.
- **FR-011**: The local stand-in checks MUST be reduced to what the official checker does not cover: no copied design-system styles, and every used class exists. Their descriptions MUST be correct.
- **FR-012**: The class contract test MUST cover every design-system class the app uses, including the ones missing today (`row__main`, `row__t`; `num` was added by feature 005), and no class the app does not use.

**Readability**

- **FR-013**: All text MUST reach a contrast of 4.5:1, or 3:1 for large text, on every background on which it appears.
- **FR-014**: FR-013 MUST be met without redefining a design-system value and without waiting for an upstream release.
- **FR-015**: Information MUST NOT become dependent on colour alone through these changes.
- **FR-026**: The 30 end-to-end runs that `docs/known-e2e-failures.md` lists for text contrast MUST pass, and their rows MUST be removed from that list. A run that then fails for another reason not on the list is a defect: it is reported and gets a specification of its own. *(Added after feature 006; numbered last so that the numbers above stay stable.)*

**Appearance**

- **FR-016**: The three typefaces MUST be loaded in the weights the design system names, from the app's own address, with readable text while they load, and MUST be available offline wherever the app is.
- **FR-017**: Drop-down lists and multi-line fields MUST use the design system's field style on every form.
- **FR-018**: Where the release offers a named size for the same purpose and with the same value as a size in the app, the app MUST use the named size. Other sizes MUST NOT change.
- **FR-019**: Labels meant for screen readers only MUST be hidden visually and remain available to assistive technology. Today the style that hides them is missing from the app, so amounts and tables show them.
- **FR-020**: Only the changes named in this specification may be visible. Before the pull request, screenshots of every screen at a phone and a computer width, before and after, taken with made-up test data, MUST be shown to the owner side by side. Problems the owner finds MUST be written down and fixed or accepted by the owner. The screenshots MUST NOT be committed, and no permanent screenshot tests are added.
- **FR-027**: At computer width, every name, label and amount that fits on one line before this feature MUST still fit on one line after it: no wrapping onto a second line, nothing cut off, no overlap. Where a wider typeface would break this, the smallest local change that keeps the line is allowed and must appear in the screenshots of FR-020. *(Added at clarification; numbered last so that the numbers above stay stable.)*

**Records**

- **FR-021**: Article V of the constitution MUST be amended through its own procedure (decision record, edit, version), so that it requires the installed checker instead of the unsafe command. The obligation to pass it MUST stay as strict as before. The amendment MUST be merged no later than the change to the check itself.
- **FR-022**: The promotion tracking file MUST record the upstream decisions of 2026-12-16: drop-down list and date field are covered by the field style; table and dialog stay in this app, because one of three products uses them. It MUST state that the upstream threshold counts products, apply that to the app's card pattern, and drop its outdated statements about the checker.
- **FR-023**: The tracking file MUST list the two open upstream topics: contrast of muted text and of control borders, and the inner spacing of multi-line fields. It MUST state that they are reported to the design system only once this repository is public.
- **FR-024**: The repository MUST have an entry instruction for agents that names the constitution, the specification-first workflow and the way to run the checks, without repeating their content.
- **FR-025**: The tracking file MUST record that this app is to be registered in the design system's list of consumers once this repository is public, with the version and whether it runs the checker. This feature MUST NOT change the design system's repository, because it is public and would name this repository, which is not public yet.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The design system's checker reports 0 violations and 0 warnings (today 6 and 1), with 0 exceptions in use.
- **SC-002**: A trial pull request with one raw colour fails, and one with a seeded warning fails (today both pass the design-system check).
- **SC-003**: The style check reports 0 findings (today 77). Every rule is unchanged or stricter, except the class-name rule, which follows the design system's naming (FR-010).
- **SC-004**: The accessibility scans report 0 contrast violations, and 0 of the 30 end-to-end runs listed for text contrast in `docs/known-e2e-failures.md` fail (today all 30).
- **SC-005**: 100% of pages show the three company typefaces, with 0 requests to third parties for them.
- **SC-006**: The owner has seen every screen before and after at two widths and found no difference that this specification does not name, or has accepted each one found.
- **SC-007**: No check that passed before this feature fails after it.
- **SC-008**: 100% of the design-system classes the app uses are covered by the contract test.

## Assumptions

**Decisions made for this draft, to be confirmed or changed at approval**

- **The feature is limited to what the release makes possible or necessary.** Merging duplicated screen patterns, moving them into shared components, and naming the remaining loose sizes (briefing items C6, C7 and most of C8) change many screens, have no link to the release and would hide real differences in the before/after comparison. They become a feature of their own.
- **Readability is fixed here now, not upstream first.** Muted text switches to the design system's next darker text colour, which measures 6.4:1 to 7.2:1 on the neutral backgrounds and 5.9:1 to 6.2:1 on the tinted ones. The cost is a weaker difference between primary and secondary text.
- **Warnings fail the check** (FR-008). This is stricter than the design system asks.
- **Dark mode is not included**, in line with the owner's earlier answer "later".

**Known gap that remains**

- Borders of buttons and form fields reach 1.1:1 to 1.8:1, where Article IV asks for 3:1. The design system has no border value that meets this, and Article V forbids inventing one here. Only the upstream contrast release can fix it. This feature records the gap and does not claim full Article IV compliance.

**Out of scope**

- The phone layout. On a phone the side navigation takes half the width, and the names of commitments and categories get no space at all, so they are invisible. This needs a decision on how navigation works on a phone, a better structure for larger components on small screens and probably more breakpoints, and therefore a specification of its own, which comes directly after this feature. It also decides how long texts behave on a phone; there, too, the owner does not want names to wrap onto a second line. It causes the other 11 failed end-to-end runs in `docs/known-e2e-failures.md`, so the end-to-end check stays red after this feature until that specification is done.
- A main heading on the monthly plan page, which has none, and no test asks for one. It was found while checking this draft and gets a specification of its own.
- The product name shown to users, which is still "Finanzplaner".
- Making checks mandatory for merging. Today no check is required, so a failed check warns but does not block. GitHub offers this setting for a private repository only on a paid plan; on the current plan it needs a public repository, which is planned for later. The decision is the owner's.

Feature 006 and feature 005 have since resolved what this list
named before: the lint error, the end-to-end tests that did not find expected page content,
the known vulnerabilities, the formatting check, and the reading of typed amounts.

**Dependencies**

- The design system release named above stays available in the public registry.
- The existing accessibility scans and end-to-end tests are the means of proof for SC-004. A test stops at its first failing scan, so contrast failures may hide further ones: all scans must be run again once contrast is fixed. Until the phone layout is fixed, some phone tests fail before they reach their scan. Those screens must be checked separately and the result recorded.
