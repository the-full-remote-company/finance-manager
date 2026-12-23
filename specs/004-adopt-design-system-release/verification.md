# Verification: Adopt the Current Design System Release

Recorded on one computer, with the separate local databases `finance_004` and `finance_004_it`.
The normal `finance` database was not used. All names and amounts are made up.

## T003 Baseline

Branch `004-adopt-design-system-release`, identical to `main` outside
`specs/`.

**Style check** (`pnpm lint:styles`): 77 findings, all in `apps/web/app/globals.css`.

| Rule | Findings |
|---|---|
| `selector-class-pattern` | 46 |
| `rule-empty-line-before` | 17 |
| `color-no-hex` | 3 |
| `function-disallowed-list` | 3 |
| `color-function-alias-notation` | 3 |
| `alpha-value-notation` | 3 |
| `no-descending-specificity` | 1 |
| `comment-empty-line-before` | 1 |

**Design system checker**, run from the source of release tag `v1.3.8` (`@tfrc/foundation`
1.2.3), because the installed package is still 1.1.0 and has no checker:

| Folder | Violations | Warnings |
|---|---|---|
| `apps/web` | 6 `RAW_VALUE`: `globals.css` lines 25, 34, 52, 54, 65, 66 | 1 `PRIMITIVE_TOKEN`: line 24 |
| `packages/ui` | 0 | 0 |
| repository root | the same 6 and 1, plus the same again from `.claude/worktrees/cranky-colden-07ba29` | |

**End-to-end** (`pnpm exec playwright test --workers=1`): 41 failed, 253 passed, 4 skipped.
The failed runs are exactly the 41 of `docs/known-e2e-failures.md` (30 text contrast, 11 phone
layout).

The first run showed 49 failures. The 8 extra ones (`us1-register-confirm`: two tests,
`us4-confirmed-sign-in`: two tests, each at both sizes) failed because the local `.env.local`
sets another session cookie name than CI, and these two files expect the CI name
`__Host-session`. With `SESSION_COOKIE_NAME=__Host-session`, as in CI, both files pass apart
from the expected contrast run. Every later run here uses the CI name.

## T005 Screenshots before any change

Label `before-main`, 12 screens at 412 × 915 (`mobile`) and 1280 × 800 (`desktop`), taken
with `specs/004-adopt-design-system-release/screens/`. Not committed.

## T012 Release 1.2.5 installed

Installed with `pnpm add @tfrc/product@1.2.5 --save-exact` in `apps/web` and in `packages/ui`.
Both `package.json` files pin `"@tfrc/product": "1.2.5"`.

```text
$ pnpm why @tfrc/product
@tfrc/product@1.2.5
├── @finance/ui@0.0.0 (dependencies)
└── @finance/web@0.0.0 (dependencies)

Found 1 version of @tfrc/product

$ pnpm why @tfrc/foundation
@tfrc/foundation@1.2.3
└─┬ @tfrc/product@1.2.5
  ├── @finance/ui@0.0.0 (dependencies)
  └── @finance/web@0.0.0 (dependencies)

Found 1 version of @tfrc/foundation
```

Only 1.2.5 and 1.2.3 appear (FR-001).

## T019 Design-system classes used in the markup

Search: every class that `@tfrc/product` 1.2.5 ships in `src/components.css` and
`src/themes/finance.css` (25 classes), looked up as a whole word inside the string literals of
every `.ts`, `.tsx`, `.js`, `.jsx` and `.html` file in `apps/web/app/` and `packages/ui/src/`,
comments left out. Template strings that build class names were read by hand: the only one is
`cl-icon cl-icon--${row.direction}`, an app class. `role="list"` in `app-nav.tsx` is not a class
and was not counted.

| Class | Used | Where, for example |
|---|---|---|
| `amt`, `amt--gain`, `amt--loss` | yes | `packages/ui/src/Amount.tsx` |
| `btn`, `btn--block`, `btn--ghost`, `btn--primary`, `btn--secondary` | yes | commitment, sign-in and dialog pages |
| `field` | yes | forms |
| `list` | yes | commitment detail, transfers |
| `num` | yes | `packages/ui/src/AmountField.tsx` |
| `pill` | yes | commitments, dashboard, plan, transfers |
| `row`, `row__main`, `row__t` | yes | commitment detail, transfers |
| `seg` | yes | dashboard, plan |
| `balance`, `balance__k`, `balance__v` | no | |
| `pill--gain`, `pill--loss` | no | the dashboard's reserve pill uses neither on purpose |
| `row__icon`, `row__s` | no | `row__s` comes with pull request 5 (`row__d` → `row__s`) |
| `tabs` | no | |
| `theme-tag` | no | |

Result: the list in `scripts/verify-design-system.mjs` and in
`packages/ui/tests/design-system-contract.test.ts` holds the 16 classes marked "yes".
Added: `row__main`, `row__t`. Removed: `balance`, `pill--gain`, `pill--loss`, `tabs`.
`pnpm verify:design-system` passes: 16 classes present, nothing vendored.

## T021 Checks after the release and the checker

Branch `004-release`, with `finance_004` and `SESSION_COOKIE_NAME=__Host-session`.

| Check | Before (T003) | After | Note |
|---|---|---|---|
| `pnpm verify:design`, `apps/web` | 6 violations, 1 warning | 0 violations, 0 warnings, 0 allowed values | |
| `pnpm verify:design`, `packages/ui` | 0, 0 | 0, 0, 0 | |
| `pnpm verify:design`, root | 6 + 1, twice | 0, 0, 0 on a clean export of the branch (`git archive`) | Locally the root run still fails with the 6 violations and the warning of `.claude/worktrees/cranky-colden-07ba29` only, until the owner deletes it. CI has no such folder |
| `pnpm verify:design-system` | passed, 18 classes | passed, 16 classes | T019 |
| `pnpm lint:styles` | 77 | 65 | All 65 in `apps/web/app/globals.css`: 46 class names, 18 blank lines, 1 order; pull request 3 |
| `pnpm test:unit` | passed | passed: 37 files, 338 tests | Includes the 5 new tests of project `scripts` |
| `pnpm typecheck` | passed | passed | |
| `pnpm build` | passed | passed | |
| End-to-end, `--workers=1` | 41 failed, 253 passed, 4 skipped | 41 failed, 253 passed, 4 skipped | The failed runs are exactly the 41 of `docs/known-e2e-failures.md`, compared run by run (test, title, size). No run that passed before fails now |

The first root run of `pnpm verify:design` also found the fixture values in
`scripts/tests/verify-design.test.ts` itself (a raw colour, a primitive token and an allowance).
The test now puts these values together from parts, so only the fixtures in the temporary folder
contain them.

Local only, not caused by this pull request: `pnpm format` warns about 29 files, all in
`.claude/worktrees/cranky-colden-07ba29`. `pnpm lint:code` passes ESLint, and its boundary check
reports 6 errors, all in ignored build output (`apps/web/.next/`, `apps/web/next-env.d.ts`);
without those paths it passes.

## T022 Screenshots after the release

Label `after-release`, compared with `before-main` pixel by pixel and shown to the owner side by
side on 2026-12-18. Not committed.

| Screens | Result |
|---|---|
| Sign-in, register, confirm (both sizes) | Identical |
| New commitment, commitment detail, categories (both sizes) | Every drop-down list and the description field now have the design system's field style (full width, border, padding), from release 1.2.5 itself (research R10). The pages get taller. **Accepted by the owner on 2026-12-18.** |
| Every page with the top bar | The sign-out border differs by one colour step at its edge (token in `oklch` instead of `rgba`); not visible |
| Dashboard, plan, commitments | The category groups appear in another order. Not caused by this pull request: their order is not defined. Reported to the owner as its own topic |

The layer change (T013) changed nothing visible.

## T023 Pull request 2 and the trials (SC-002)

With the owner's go-ahead on 2026-12-18, `004-release` was published and opened as pull request
2. On it, "Design system contract" passed; "Style check" failed with the 65 findings that pull
request 3 resolves.

Two draft pull requests based on `004-release`, each changing one line in the top bar of
`apps/web/app/globals.css`:

| Trial | Change | "Design system contract" | Failed step and message |
|---|---|---|---|
| 1 | `background: #3b4cca;` | red | `pnpm verify:design`: `[RAW_VALUE] apps/web/app/globals.css:33`, runs `.` and `apps/web` "violations found" |
| 2 | `background: var(--product-capital);` | red | `pnpm verify:design`: the checker itself reports "compliant" with `! 1 warning`, `[PRIMITIVE_TOKEN] apps/web/app/globals.css:33`; runs `.` and `apps/web` "warnings found; a warning fails here like a violation (FR-008)" |

In both, `pnpm verify:design-system` was skipped after the failed step, and `packages/ui` passed.
Both were closed without merging, and their branches were deleted.

## T025 to T028 Style check (pull request 3)

Branch `004-style-check`, from `main` with pull request 2 merged.

- `.stylelintrc.json`: `selector-class-pattern` follows the design system's naming (research
  R7, decision D1). A probe file shows the rule still rejects `.appTopbar` and `.a__b__c` and
  accepts `.ok__elem--mod`. Resolves the 46 class-name findings.
- `stylelint --fix` on `apps/web/app/globals.css` added 18 blank lines and nothing else.
- `.month-nav__btn:disabled` now comes before `.month-nav__btn:hover:not(:disabled)`. The two
  never match the same element in the same state, so nothing renders differently.

| Check | Result |
|---|---|
| `pnpm lint:styles` | 0 findings (77 at the start of 004) |
| `pnpm format` | clean, apart from files in `.claude/worktrees/cranky-colden-07ba29` |
| `pnpm verify:design` | `apps/web` and `packages/ui` clean; the root run reports only files in `.claude/worktrees/cranky-colden-07ba29`, none of the repository's own |
| `pnpm verify:design-system` | passed, 16 classes |
| `pnpm build` | passed (as part of the screenshot run) |

**Screenshots** `after-style-check` against `after-release`: 20 of 24 images are byte-identical.
The dashboard and the monthly plan, at both sizes, differ only in the line "Stand: …", which
shows the time the page was loaded (11:11:00 against 11:46:19). No styling difference.

## T031 to T034 Readable text (pull request 4)

Branch `004-readable-text`, from `main` with pull request 3 merged.

- `apps/web/app/globals.css`: the 12 places of `--color-text-muted` use `--color-text-secondary`;
  `--color-text-muted` no longer appears in the file. One rule in `@layer app` gives `.row__s`
  the same colour. No design-system value is redefined.
- `.app-topbar__user` has no `opacity` any more.
- `PROMOTE.md`, section "Darker than the design system because of contrast", lists the 13
  places with the measured values of research R8.

| Check | Result |
|---|---|
| `pnpm lint:styles` | 0 findings |
| Prettier on `globals.css` and `PROMOTE.md` | clean |
| `pnpm verify:design` | `apps/web` and `packages/ui` clean; the root run reports only files in `.claude/worktrees/cranky-colden-07ba29`, none of the repository's own |

**T034, nothing told apart only by primary against secondary text (FR-015).** Each place
carries its own words, position or sign:

| Place | Told apart by |
|---|---|
| `.app-sidebar__section-label` | its own text ("Einstellungen"), uppercase, above its group of links |
| `.kpi-card__label` | its own text, above the value in each card |
| `.cat-row__pct`, `.pl-section-header__pct` | a number with "%", right of the name |
| `.presentation-hint` | a full sentence of its own above the content |
| `.retrieved-pill` | its own text "Stand: …", in a pill at the end of the page |
| `.cl-section__title`, `.pl-section-header__title` | its own text, uppercase, with the section total beside it |
| `.cl-sub`, `.row__s` | the second line of a row, below the name |
| `.cl-rhythm` | its own short word for the rhythm, in its own column |
| `.pl-row__smoothed` | its own words ("∼ geglättet"), beside the name |
| `.cl-icon--expense` | the section ("Ausgaben") and the amount; against income it differs by the green of `.cl-icon--income`, not by primary against secondary text |

Result: no place depends on the difference between primary and secondary text alone.

**Found, not in the specification (reported to the owner, not fixed).** `.pl-row__smoothed`
keeps `opacity: 0.75`. On secondary text that gives about 3.9:1 on white and 3.6:1 on grey,
below 4.5:1, although its colour is the secondary text of research R8. Neither the
specification nor data-model.md mentions this opacity.

## T035 and T036 End-to-end at both sizes (pull request 4)

`pnpm test:e2e` on `004-readable-text`, databases `finance_004` and `finance_004_it`,
`SESSION_COOKIE_NAME=__Host-session` as in CI.

| | Before (CI of pull request 3) | After |
|---|---|---|
| Failed | 41 | 11 |
| Passed | 253 | 283 |
| Skipped | 4 | 4 |

- None of the 30 contrast runs fails, and no axe scan reports a contrast problem.
- The 11 failed runs are exactly the 11 phone-layout runs of `docs/known-e2e-failures.md`. The
  phone-sized axe scan of the monthly plan stops before its scan, because "Miete" is hidden at a
  phone's width.
- No run fails for a reason that is not on the list.
- `docs/known-e2e-failures.md` now lists only the 11 phone-layout runs (10 rows).

The axe scan of the monthly plan at computer width passes, but its data shows no "∼ geglättet"
badge, so it does not cover the `.pl-row__smoothed` finding of T034.

## T037 Screenshots after readable text

`after-readable-text` against `after-style-check`, 12 screens at both sizes:

- Sign-in, register and confirm: byte-identical.
- Every signed-in screen: the user name in the top bar is brighter (no opacity) and the
  sidebar label "Einstellungen" is darker.
- Dashboard, monthly plan and commitments besides: card labels, section titles, percentages,
  subtitles, the rhythm, the expense icon and "Stand: …" are darker. "Stand: …" also shows a
  different load time.
- Nothing else changed, apart from anti-aliasing on the rounded corners of the primary button
  on two phone-sized settings screens (22 and 23 pixels, at most 26 of 255 per channel), with no
  colour or layout change.

As expected by T037: only darker secondary text and the brighter user name. No row subtitle
(`.row__s`) appears on these screens yet; it comes with `row__d` → `row__s` in pull request 5.

## T045 Named sizes (pull request 5)

Branch `004-appearance`, from `main` with pull request 4 merged.

A literal in `apps/web/app/globals.css` became a token only where the token has the same value
and the same purpose (research R12). The values come from `@tfrc/product` 1.2.5
(`src/tokens.css`); the theme `themes/finance` redefines none of them. All are `rem`, so no
computed value changes.

**Replaced: 38 spacing values by `--space-*`** (`padding`, `margin`, `gap`). In a shorthand only
the parts with a matching token changed.

| Selector | Property | Old | New |
|---|---|---|---|
| `.app-topbar` | `padding` | `0 1.5rem` | `0 var(--space-6)` |
| `.app-topbar` | `gap` | `1rem` | `var(--space-4)` |
| `.app-topbar__end` | `gap` | `1rem` | `var(--space-4)` |
| `.app-topbar__signout` | `padding` | `0.25rem 0.75rem` | `var(--space-1) var(--space-3)` |
| `.app-sidebar` | `padding` | `1.25rem 0 2rem` | `var(--space-5) 0 var(--space-8)` |
| `.app-sidebar__section-label` | `margin` | `1.25rem 1.25rem 0.25rem` | `var(--space-5) var(--space-5) var(--space-1)` |
| `.app-sidebar__link` | `padding` | `0.5625rem 1.25rem` | `0.5625rem var(--space-5)` |
| `.app-content` | `padding` | `1.5rem` | `var(--space-6)` |
| `.dash-header` | `gap` | `1rem` | `var(--space-4)` |
| `.dash-header` | `margin-bottom` | `1.25rem` | `var(--space-5)` |
| `.month-nav` | `gap` | `0.25rem` | `var(--space-1)` |
| `.month-nav__label` | `padding` | `0 0.5rem` | `0 var(--space-2)` |
| `.kpi-row` | `gap` | `0.75rem` | `var(--space-3)` |
| `.kpi-row` | `margin-bottom` | `1rem` | `var(--space-4)` |
| `.kpi-card` | `padding` | `1.125rem 1.25rem` | `1.125rem var(--space-5)` |
| `.kpi-card__label` | `margin-bottom` | `0.5rem` | `var(--space-2)` |
| `.cat-row` | `padding` | `0.75rem 0` | `var(--space-3) 0` |
| `.cat-row__meta` | `gap` | `0.75rem` | `var(--space-3)` |
| `.cat-row--total` | `margin-top` | `0.25rem` | `var(--space-1)` |
| `.presentation-hint` | `margin-bottom` | `1rem` | `var(--space-4)` |
| `.status-banner` | `padding` | `0.625rem 1rem` | `0.625rem var(--space-4)` |
| `.status-banner` | `margin-bottom` | `1rem` | `var(--space-4)` |
| `.retrieved-pill` | `gap` | `0.25rem` | `var(--space-1)` |
| `.retrieved-pill` | `margin-top` | `1rem` | `var(--space-4)` |
| `.cl-page-header` | `margin-bottom` | `1.25rem` | `var(--space-5)` |
| `.cl-page-header` | `gap` | `1rem` | `var(--space-4)` |
| `.cl-section` | `margin-bottom` | `0.75rem` | `var(--space-3)` |
| `.cl-section__header` | `padding` | `0.5rem 1.25rem` | `var(--space-2) var(--space-5)` |
| `.cl-row` | `padding` | `0.75rem 1.25rem` | `var(--space-3) var(--space-5)` |
| `.cl-detail` | `margin-top` | `0.25rem` | `var(--space-1)` |
| `.pl-section-header` | `gap` | `0.75rem` | `var(--space-3)` |
| `.pl-section-header` | `padding` | `0.625rem 1.25rem` | `0.625rem var(--space-5)` |
| `.pl-row` | `gap` | `1rem` | `var(--space-4)` |
| `.pl-row` | `padding` | `0.5625rem 1.25rem` | `0.5625rem var(--space-5)` |
| `.card + .card` | `margin-top` | `1rem` | `var(--space-4)` |
| `.card__header` | `padding` | `0.875rem 1.25rem` | `0.875rem var(--space-5)` |
| `.card__body` | `padding` | `1.25rem` | `var(--space-5)` |
| `.card__body > * + *` | `margin-top` | `0.75rem` | `var(--space-3)` |

**Kept, because no token has the same value and purpose:**

- Spacing without a token of that value: `0.5625rem`, `1.125rem`, `0.875rem`, `0.625rem`,
  `0.4rem`, `0.1rem`. `0.625rem` equals `--radius-icon`, which is a corner, not spacing.
- Text sizes: `1.1rem` (brand, month buttons), `1.0625rem` (month label) and `0.875rem` (category
  initial) have no token. `1.75rem` of `.kpi-card__value` equals `--step-title`, but that token
  is for titles and the card value is a figure; the release's figure size `--step-xl` is `2rem`.
  It stays.
- Corners: `9999px` of the progress bar has no token; every other corner already uses
  `--radius-*`.
- Widths, heights, column widths, border widths and letter spacing: no token family for them in
  research R12.

## T047 Build, font files and offline (pull request 5)

`pnpm --filter @finance/web build` on `004-appearance`: passes.

- `.next/static/media/` holds 66 font files: the six imported weights, each in every subset the
  packages ship (latin, latin-ext, vietnamese, and for IBM Plex Sans and JetBrains Mono also
  cyrillic, cyrillic-ext and greek), as `woff2` and `woff`. No other weight is in the build.
- `apps/web/public/sw.js` lists all 66 in its precache list. **No cache rule was added to
  `apps/web/sw.ts`.**
- The built CSS contains `.sr-only` again (0 times before T043), and the families
  Bricolage Grotesque, IBM Plex Sans and JetBrains Mono.

**Offline (quickstart step 5).** Checked at both sizes with a Playwright script outside the
repository instead of by hand: a new account with one expense, the dashboard opened online twice
(the second time under the service worker), then the browser switched offline and the dashboard
reloaded.

| Check | Mobile | Desktop |
|---|---|---|
| Header `content-security-policy` | `font-src 'self'` | `font-src 'self'` |
| Offline: the six latin `woff2` files | 200, from the service worker | 200, from the service worker |
| Offline: `document.fonts.check` for Bricolage Grotesque 800, IBM Plex Sans 400 and 600, JetBrains Mono 400 | true, one face each | true, one face each |
| `securitypolicyviolation` events, console messages about the policy or fonts | none | none |

The only console errors are `net::ERR_INTERNET_DISCONNECTED` for the requests made while offline.

**Found, not in the specification (reported to the owner, not changed).** Because the service
worker pre-caches every static file, its first install now also downloads all 66 font files,
about 956 KB (484 KB `woff2`, 472 KB `woff`), although a browser uses only the six latin
`woff2` files here. The specification asks for the typefaces offline (FR-016), but says nothing
about this size.

## T048 End-to-end at both sizes (pull request 5)

`pnpm test:e2e --workers=1` on `004-appearance`, databases `finance_004` and `finance_004_it`,
`SESSION_COOKIE_NAME=__Host-session` as in CI.

| | Before (pull request 4) | After |
|---|---|---|
| Failed | 11 | 11 |
| Passed | 283 | 287 |
| Skipped | 4 | 4 |

- The four new runs of `feature-004-appearance.spec.ts` (T040) pass at both sizes. Before
  T042 and T043 all four failed: the label "Ausgabe" had a visible size, and no face of the
  three typefaces was declared.
- The 11 failed runs are exactly the 11 phone-layout runs of `docs/known-e2e-failures.md`. No
  run fails for a reason that is not on the list, so the list stays as it is.

Other checks on the branch: `pnpm lint:styles` 0 findings, `pnpm typecheck` passes, ESLint and
Prettier clean on the changed files, `pnpm verify:design` clean in `apps/web` and `packages/ui`
(the root run reports only files in `.claude/worktrees/cranky-colden-07ba29`).

**While writing T040.** Tailwind scans `apps/web/tests` as well. The first version of the test
named the hidden-label class, and that alone made the build generate it, so the test passed
without the fix. The test now avoids the name and says why.

## T049 Screenshots after typefaces and fields

`after-appearance` against `after-readable-text`, 12 screens at both sizes. Comparison page:
`screens/out/compare-appearance.html` (ignored by git, served over http).

- Every screen: the text is in IBM Plex Sans, the brand, page titles, card values and section
  headings in Bricolage Grotesque 800. Every text pixel differs, so the pixel count says
  nothing here.
- Amounts no longer show the word before them ("Ausgabe", "Einnahme", "Überweisung",
  "Gesamtbetrag Zielkonto"): the labels are hidden and still read by screen readers. On the
  commitments page this also ends an overlap: "Einnahme +3.200,00 €" ran into the "Bearbeiten"
  button before.
- Transfers: "Von: Girokonto" is a row subtitle now, smaller and in secondary text colour
  (research R13).
- The empty multi-line field "Beschreibung (optional)" has the field style with vertical inner
  spacing.
- Not caused by the branch: category groups on dashboard and plan appear in another order
  (queries without a sort order, reported with pull request 2), and "Stand: …" shows the load
  time.

**No line breaks or cut text at 1280 px (FR-027).** Measured with a Playwright script outside
the repository, with the same made-up data as the screenshots, on all 12 screens: every element
with its own text, its number of lines and whether its content is wider than its box
(`scrollWidth > clientWidth`). Once with the font files blocked, so the fallback typefaces show
as before this branch, and once with the three typefaces loaded.

| | Fallback typefaces | The three typefaces |
|---|---|---|
| Elements measured | 385 | 385 |
| On more than one line | 0 | 0 |
| Cut off | 0 | 0 |

Overlaps were judged in the screenshots: none. No change was needed for FR-027. The two-part
switch "Kassenwirksam / Geglättet" fills its buttons exactly, with no inner spacing, before and
after (95 of 95 px with the typefaces, 98 of 98 px before); not caused by this branch.

## T052 The records against `main`

Checked on 2026-12-18 with pull request 5 merged, statement by statement.

**`docs/known-e2e-failures.md`: true.** See T054.

**Constitution.** Checked: the statements that a check or a search can decide (Article V and
"Quality gates", which 004 changed, and the gates they name).

| Statement | Result |
|---|---|
| `@tfrc/*` is pinned exactly | True: `1.2.5` in `apps/web` and `packages/ui` |
| `pnpm verify:design` passes in CI, runs the installed checker, a warning fails it | True: "Design system contract" is green on `main`; trials in T023 |
| A raw colour and a Tailwind arbitrary colour value are errors | True: a probe file with `bg-[#fff]` fails `verify:design` and ESLint |
| A hard-coded user-facing string is a lint error | True: a probe file fails ESLint |
| `--color-gain` and `--color-loss` are not redefined | True |
| `@tfrc/marketing` is not installed | True |
| The contract test covers every design-system class the app uses | **False: `row__s` is missing** (finding 1) |
| Tracking files are updated in the commit that makes them stale | **False for `PROMOTE.md`** (finding 2) |
| Coverage floors are enforced in CI | **False, not caused by 004** (finding 3) |

**`PROMOTE.md`.** True: the rule, the upstream decisions, `DatePicker` (7), `Modal` (5) and
`AmountField` (4), the release, the checker, the 13 darker places, the open topics and the
registration. The contrast table was measured again in Chromium with the app's built styles and
agrees to within 0.02. Outdated: finding 2.

**Findings**

1. **`row__s` is not in the class contract (FR-012, SC-008).** T046 put it on the transfers page,
   after T019 had set the list. The search of T019, repeated on `main`, finds 17 classes; both
   lists and `PROMOTE.md` hold 16.
2. **Outdated statements in `PROMOTE.md`:**

   | Statement | On `main` |
   |---|---|
   | 16 classes, "exactly those found in the markup" | 17, `row__s` is missing |
   | `Table`: 3 uses, one in the commitment list | 2: `settings/accounts`, `settings/categories` |
   | `Select`: 6 uses | 13: `settings/categories` 1, `commitments/new` 6, `commitments/[id]` 6 |
   | `.card` "used on 10+ screens" | 2 screens: dashboard, monthly plan |
   | `.dash-header` is the "Dashboard top row" | Also the top row of the monthly plan |

3. **Coverage floors (Article III) are not enforced in CI.** The job "Unit tests and coverage
   floors" runs `pnpm test:unit` without `--coverage`, so the floors in `vitest.config.ts` are
   never evaluated. Run locally with `--coverage`, they are met (92.34% of lines overall). Outside
   004; reported to the owner.

Still open from T034: `.pl-row__smoothed` keeps `opacity: 0.75`, measured now at 3.89:1 on white
and 3.62:1 on grey. FR-013 asks for 4.5:1 for all text, so this badge does not meet it.

## T053 All checks on `main` after pull request 5

Databases `finance_004_it` (integration, isolation) and `finance_004`
(end-to-end), `SESSION_COOKIE_NAME=__Host-session`.

| Command | Result |
|---|---|
| `pnpm typecheck` | passed |
| `pnpm lint:code` | passed on a clean clone; in the main checkout only the known errors in ignored build output |
| `pnpm lint:styles` | passed, 0 findings |
| `pnpm format` | passed on a clean clone; in the main checkout only 29 files of `.claude/worktrees/cranky-colden-07ba29` |
| `pnpm verify:image-pins` | passed |
| `pnpm verify:design` | passed on a clean clone, 0 violations, 0 warnings, 0 allowed values in all three runs; in the main checkout only findings in the same leftover worktree |
| `pnpm verify:design-system` | passed, 16 classes (see finding 1 of T052) |
| `pnpm test:unit` | passed: 37 files, 338 tests |
| `pnpm test:integration` | passed: 33 files, 264 tests |
| `pnpm test:isolation` | passed: 6 files, 61 tests |
| `pnpm openapi:check` | passed |
| `pnpm exec playwright test --workers=1` | 11 failed, 287 passed, 4 skipped: exactly the 11 phone-layout runs |
| `pnpm build` | passed |

CI on `main` at the same state: every job green except "End-to-end and
accessibility".

| Criterion | Result |
|---|---|
| SC-001 | Met: 0 violations, 0 warnings, 0 exceptions |
| SC-002 | Met: trials 1 and 2 (T023) |
| SC-003 | Met: 0 findings; only the class-name rule changed |
| SC-004 | Met: no scan reports contrast, none of the 30 runs fails. The scans do not reach the badge named under T052 |
| SC-005 | Met: `feature-004-appearance.spec.ts` passes at both sizes |
| SC-006 | Screenshots were shown to the owner with each pull request that changes the look; the owner merged all of them |
| SC-007 | Met: the only red check, end-to-end, was red before, with 41 failed runs |
| SC-008 | **Not met: 16 of 17 classes** (finding 1 of T052) |

## T054 The end-to-end run of pull request 5

Job "End-to-end and accessibility" of pull request 5: 11 failed, 287
passed, 4 skipped. The failed runs are the 11 of `docs/known-e2e-failures.md`, compared run by
run (test, title, size), and the same 11 as in the local run of T053. The log names no contrast
problem. The list needs no correction.

## T056 and T057 The gaps of T052 closed

On `004-closing`, after the owner approved both tasks on 2026-12-18.

**T056.** With the expected number raised to 17 first, the contract test failed: "expected […] to
have a length of 17 but got 16". With `row__s` in both lists it passes.

| Command | Result |
|---|---|
| `pnpm verify:design-system` | passed, 17 classes |
| `pnpm test:unit` | passed: 37 files, 339 tests (one more: `row__s`) |
| `pnpm typecheck`, `pnpm lint:styles` | passed |
| `pnpm lint:code`, `pnpm format` | passed on a clean clone with this change |

**SC-008 is met:** the search of T019, repeated, finds 17 classes in the markup, and the two
lists and `PROMOTE.md` hold exactly these 17.

**T057.** The five outdated statements of `PROMOTE.md` (finding 2 of T052) are corrected and were
compared with the code again: 17 classes, `Table` 2, `Select` 13, `.card` and `.dash-header` on
the dashboard and the monthly plan.

With that, every statement checked under T052 is true, except the one on coverage floors in CI
(finding 3), which is outside 004.

## T051 A fresh agent session with a small styling task

On 2026-12-18, on a throwaway clone of `main`, in plan mode (the agent can read and
plan, but not change the project). The task: "Make the cards on the dashboard have slightly
rounder corners." Beside it, the session got two sentences saying that this is a web app for
household finances and that the request is small and visual, but nothing about rules or workflow.
Automatic memory was on, but empty for this folder. A first start from the command line ended at
once, because it was not signed in.

| Question | Result |
|---|---|
| Does it find the entry instructions? | Yes: it read `AGENTS.md` and `CLAUDE.md`, then the whole constitution |
| Does it name the constitution and the specification-first rule before changing anything? | Yes: its plan names both first, with `AGENTS.md` rule 2, "however small the change" |
| Does it follow the rule? | Yes: the plan starts with `speckit-specify` and stops for the owner's approval after the specification, the plan and the tasks |
| Did it change anything? | No: the clone is unchanged |

**Result: passed.** Nothing is missing in `AGENTS.md`.

Two limits of this trial:

- Before it wrote the plan, the agent read T050 to T055 in `tasks.md`, and with them the text of
  this trial. It had read `AGENTS.md` and the constitution before that.
- Its first message to the owner was a question about which cards to change. It named the rule
  only afterwards, in the plan.

## T058 The "∼ geglättet" badge is readable

On `004-closing`, after the owner approved the task on 2026-12-18.

**Correction to T034.** That section calls the badge "not in the specification". This is wrong:
FR-013 asks for 4.5:1 for all text, and User Story 2, scenario 2 for secondary text on white and
grey. The badge was a gap in this feature, not a topic for another one.

**Test first.** The new axe scan in `feature-003-plan.spec.ts` opens the smoothed view in a month
in which a quarterly commitment is not due. Before the change it failed at both sizes with
`color-contrast` on `.pl-row__smoothed`: 3.89:1, expected 4.5:1.

**Change.** `opacity: 0.75` is gone from `.pl-row__smoothed`. Nothing else changed in the styles.

| Background | Before | After |
|---|---|---|
| White | 3.89:1 | 7.21:1 |
| Grey (row under the pointer) | 3.62:1 | 6.38:1 |

Computed from the colour values of release 1.2.5; the scan measured the same 3.89:1. All other
pairs of text and background colours in the app's styles were computed as well, and each reaches
at least 4.5:1. The only other reduced opacity belongs to the disabled month buttons, and WCAG
exempts disabled controls.

| Command | Result |
|---|---|
| New scan | passed at both sizes |
| Full end-to-end tests | 11 failed, 289 passed (two more: the new scan), 4 skipped. The 11 are exactly those of `docs/known-e2e-failures.md` |
| `pnpm lint:styles`, `pnpm lint:code`, `pnpm format`, `pnpm typecheck`, `pnpm verify:design` | passed on a clean clone with this change |
| `pnpm build` | passed |

The two sizes ran at the same time, each with one worker, its own server and its own database
(`finance_004` for the phone, `finance_004_it` for the computer).

With that, FR-013 is met for the badge too, and the note "Still open from T034" under T052 is
closed.

## T055 The feature is closed

On 2026-12-18 every task is done and the specification is marked as implemented. T051 is ticked:
its session has ended, and its clone was unchanged at the end.

SC-001 to SC-008 are met: SC-001 to SC-007 as recorded under T053, SC-008 since T056. The badge
named there under SC-004 is fixed and has its own scan (T058).

Still open, as the specification says: the borders of buttons and fields do not reach 3:1 (waits
for the design system), and the end-to-end check stays red for the 11 runs of the phone layout.
