# Research: Adopt the Current Design System Release

Measured on 2026-12-18 on the feature branch (equal to `main` outside `specs/`).
The design system was read at its release tag `v1.3.8`, which published `@tfrc/product` 1.2.5
and `@tfrc/foundation` 1.2.3. Every decision names the requirement it serves.

## R1. Which release, and how to be sure it is installed (FR-001)

**Finding.** npm serves `@tfrc/product` 1.2.5 (published 2026-12-17 00:34 UTC) and
`@tfrc/foundation` 1.2.3. No newer version exists. Two packages declare the dependency:
`apps/web` and `packages/ui`, both at `1.1.0`. pnpm skips packages younger than a day and
installs the previous one without saying so (upstream `CONSUMING.md`).

**Decision.** Both packages declare `"@tfrc/product": "1.2.5"`, installed with the version
named explicitly. After the install, `pnpm why @tfrc/product` and `pnpm why @tfrc/foundation`
must show only 1.2.5 and 1.2.3. That output is recorded in `verification.md`.

**Alternatives.** A root-level dependency instead of two: it would hide which package uses the
design system, and the checker reads the pin from the package that declares it.

## R2. Cascade layers (FR-004)

**Finding.** `globals.css` imports the design system, then Tailwind, and leaves all app styles
unlayered. Unlayered styles beat every layer, including utilities. The release puts its reset in
`@layer base` and its components in `@layer components`, and asks consumers to declare
`@layer theme, base, components, app, utilities;` once, before any import. The only Tailwind
utility used in markup is `sr-only` (two places in `packages/ui`).

**Decision.** `globals.css` starts with that layer statement. All app styles move into
`@layer app`. They keep winning over the design system's components, and `sr-only` wins over
them, as the design system prescribes.

**Risk.** Since the reset now sits in a layer, an app style that had no effect may take effect
(spec, edge cases). The before/after screenshots (R15) look for exactly this.

## R3. The top bar (FR-002, FR-003)

**Finding.** The released checker, run from its source at `v1.3.8` against today's files,
reports 6 raw colours and 1 warning, all in the top bar (`globals.css` lines 24 to 66). The
release added tokens for exactly this purpose.

**Decision.**

| Today | After | Meaning |
|---|---|---|
| `#fff` (3 times) | `var(--color-accent-fg)` | Text on the accent surface |
| `rgba(255 255 255 / 0.3)` | `var(--color-accent-fg-line)` | Border of the sign-out button |
| `rgba(255 255 255 / 0.5)` | `var(--color-accent-fg-line-hover)` | Its border on hover |
| `rgba(255 255 255 / 0.12)` | `var(--color-accent-fg-hover-bg)` | Its background on hover |
| `var(--product-capital)` | `var(--theme-product-hue)` | Background, from the finance theme |

All values are identical, so the top bar looks the same. The user name loses its
`opacity: 0.8`. Full white on the top bar measures 5.24:1 (today about 4.0:1).

## R4. Running the checker safely, and letting warnings fail (FR-006, FR-007, FR-008)

**Finding.**

- CI runs `npx --yes tfrc-verify` as soon as anyone publishes a package of that name. The name is
  not owned by the company (upstream ADR 0012).
- The checker comes with `@tfrc/product` 1.2.5 as the command `tfrc-verify`. It checks the folder
  it is given, reads the pins from that folder's `package.json` and recognizes the design system
  from imports in the source too. Exit codes: 0 compliant, 1 violations, 2 usage error.
  Warnings never change the exit code and have no option to do so.
- At the repository root it scans every source file (424 today) and finds the same 6 + 1. The
  root `package.json` declares no `@tfrc/*` dependency, so the pins are only checked when the
  checker runs in `apps/web` and `packages/ui`.
- `@tfrc/product` does not export its `bin` path, so it cannot be found with `require.resolve`.

**Decision.** A small script, `scripts/verify-design.mjs`, started by `pnpm verify:design`:

1. Takes the installed file `apps/web/node_modules/@tfrc/product/bin/tfrc-verify.js`. If the file
   does not exist, it stops with "design system not installed" and exit code 1. It never asks a
   registry for anything.
2. Runs it three times with `node`: for the repository root (all files), for `apps/web` and for
   `packages/ui` (the pins).
3. Fails if a run fails, or if a run prints a warning (the line that starts with `!` and contains
   `warning`). An allowed raw value (`tfrc-allow-raw`) also fails, because FR-005 forbids
   exceptions in this feature.

The CI job "Design system contract" runs `pnpm verify:design` and then the existing
`pnpm verify:design-system`. The step with `npm view` and `npx` is removed.

**Local note.** The checker scans everything below the root that is not in its skip list, which
includes `.claude/worktrees/cranky-colden-07ba29` on the owner's machine. Until the owner deletes
that worktree (006, T047), a local run reports each finding twice. CI is not affected.

**Alternatives.**
- *`pnpm exec tfrc-verify`*: falls back to any command of that name on the `PATH`.
- *A script in each package*, as upstream suggests: it does not cover files outside the two
  packages, and warnings would still pass.
- *Waiting for foundation 2.0.0*, where warnings become errors: no date.

## R5. Amending Article V (FR-021)

**Finding.** Article V says "`npx tfrc-verify` MUST pass in CI", and "Quality gates" repeats it.
An amendment needs a numbered decision record, the edit and a version bump. The last record is
`decisions/0012-dependency-update-automation.md`.

**Decision.** `decisions/0013-run-the-installed-design-system-checker.md`, then the edit:
"`pnpm verify:design` MUST pass in CI. It runs the `tfrc-verify` of the installed design system,
never a downloaded one, and a warning fails it like a violation." The same words go into
"Quality gates". Version 1.0.0 → **1.1.0** (MINOR), because failing on warnings is a new
requirement. Nothing that was compliant becomes non-compliant. The record and the edit come in
the first pull request, before the check changes (FR-021).

## R6. Local stand-in and contract test (FR-011, FR-012)

**Finding.** `scripts/verify-design-system.mjs` checks four things: exact pins, no
`@tfrc/marketing`, no copied design-system CSS, and that the used classes exist. Its header still
says the checker does not exist. The real checker now covers the first two (`VERSION_PIN`,
`MIXED_DIALECT`). The contract test lists 18 classes. Since feature 005 it includes `num`.
`row__main` and `row__t` are used (transfers page) but not listed. `.tabs` and `.balance` are
listed but probably not used anywhere.

**Decision.** The script keeps only the two checks the checker lacks: no copied CSS, and every
listed class exists in the installed package. Its comments describe the current state. The class
list of the script and of the test is set from a search of all markup. Both lists stay separate
on purpose, as their comments explain.

## R7. The 77 findings of the style check (FR-010, SC-003)

| Count | Rule | How it is resolved |
|---|---|---|
| 6 | `color-no-hex`, `function-disallowed-list` | Tokens (R3) |
| 6 | `color-function-alias-notation`, `alpha-value-notation` | Gone with the same three `rgba()` (R3) |
| 18 | `rule-empty-line-before`, `comment-empty-line-before` | Blank lines, by `stylelint --fix` |
| 1 | `no-descending-specificity` | Reorder `.month-nav__btn:disabled` before its `:hover` rule |
| 46 | `selector-class-pattern` | The rule follows the design system's naming (see below) |

**The 46 class names, decided by the owner on 2026-12-18 (D1).** The rule comes from
`stylelint-config-standard` and expects plain kebab-case. The app's 31 own classes follow the
design system's naming (`row__main`, `btn--primary`), as does every class the design system ships.
`.stylelintrc.json` sets the rule's pattern to that naming:

```text
^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$
```

All 31 class names match. Names such as `appTopbar`, `Row__t`, `a__b__c` or `x---y` still fail.
The rule stays on for every style file, and its message names the design system's naming. No class
is renamed, so markup and tests do not change.

**Alternative rejected.** Renaming the 31 classes to plain kebab-case: no visible change, but
about 25 source files and 7 test files would change, and the markup would mix two naming styles.

## R8. Readable text (FR-013 to FR-015, FR-026)

**Finding.** Computed from the release's colour values:

| Background | Muted text today | Secondary text |
|---|---|---|
| White (cards, lists) | 3.02:1 | 7.21:1 |
| Page background | 2.85:1 | 6.80:1 |
| Grey (sunken) | 2.67:1 | 6.38:1 |
| Green tint (success, gain) | 2.57 to 2.61:1 | 6.13 to 6.23:1 |
| Red tint (danger, loss) | 2.47 to 2.49:1 | 5.88 to 5.93:1 |

The app uses `--color-text-muted` in 12 places in `globals.css`, none in markup. Two design
system components use it too: the row subtitle `.row__s` (used by the app) and the tab bar
`.tabs` (not used).

**Decision.** The 12 places use `--color-text-secondary`. One rule in `@layer app` gives
`.row__s` the same colour. No design-system value is redefined (FR-014). Every changed place is
listed in `PROMOTE.md` as "darker than the design system, because of contrast", so that a later
release with a darker muted colour can undo it (spec, user story 2, scenario 3). Nothing that
today is told apart only by muted versus primary text loses its meaning: the places carry
labels, positions or signs as well (checked against the screens during R15).

**Known gap, unchanged.** Borders of buttons and fields stay below 3:1. The release offers no
border value that reaches it.

## R9. Typefaces (FR-016, SC-005)

**Finding.** The release names Bricolage Grotesque 800, IBM Plex Sans 400/500/600/700 and
JetBrains Mono 400, all under the SIL Open Font Licence, and ships no font files. Upstream
suggests `next/font/google` or the `@fontsource` packages. The content security policy allows
fonts only from the app's own address (`font-src 'self'`).

**Decision.** The three `@fontsource` packages, pinned exactly, imported per weight at the top of
`globals.css`. The build copies the files to `/_next/static/media/`, so they come from the app's
own address. Their CSS uses `font-display: swap`, so text is readable while they load. Adding
three packages needs a decision record:
`decisions/0014-self-hosted-typefaces-from-fontsource.md`.

**Offline.** The service worker pre-caches the build's static files. The quickstart checks that
the font files are in that list. If not, one cache rule for `/_next/static/media/` is added.

**Alternatives.**
- *`next/font/google`*: no new package, and good fallback metrics. But every build downloads from
  Google, so a build without that network fails. That is an external service.
- *Font files copied into the repository*: no package, but 10 binary files without a version or
  an update path.

## R10. Drop-down lists and multi-line fields (FR-017)

**Finding.** The release styles `.field select` and `.field textarea` like `.field input`. Every
drop-down list (the `Select` component) and the one multi-line field already sit inside `.field`. They change with
the update itself. The release gives multi-line fields no vertical inner spacing.

**Decision.** No markup change. One rule in `@layer app`: `.field textarea` gets
`padding-block: var(--space-2)`. The gap is recorded in `PROMOTE.md` as an upstream topic (FR-023).

## R11. Labels for screen readers only (FR-019)

**Finding.** `sr-only` is a Tailwind utility. Tailwind 4 generates only the utilities it finds in
the files it scans, starting from the app. `packages/ui` is outside, so the built CSS contains no
`.sr-only`, and "Ausgabe", "Einnahme" and the table captions are visible.

**Decision.** `globals.css` gets `@source "../../../packages/ui/src";`. An end-to-end check makes
sure the word "Ausgabe" before an amount is hidden on screen and still in the accessibility tree.

## R12. Named sizes (FR-018)

**Decision.** In `globals.css`, a literal length is replaced by a design-system token only when
the token has the same value and the same purpose: spacing by `--space-*`, text sizes by
`--step-*`, corners by `--radius-*`. Other values stay. No computed value changes.

## R13. The class `row__d` (spec, edge cases)

**Finding.** One place on the transfers page ("Von: account") uses `row__d`, which nothing
defines. The design system's subtitle class at the same position is `row__s`.

**Decision.** It becomes `row__s`. On the transfers page, the source line then looks like every
other subtitle in a row: smaller, in secondary text colour. The screenshots show it.

## R14. Nothing breaks onto a second line at computer width (FR-027)

**Decision.** Checked with the screenshots (R15) at 1280 px. Where a wider typeface breaks a line,
the smallest local change is made (for example a column width), and it appears in the
screenshots. No permanent test is added for it. The phone is not judged for this; that is the
phone layout specification.

## R15. The before/after screenshots (FR-020, SC-006)

**Decision.** A script, kept outside the committed tests, signs in with made-up data in a
separate test database (never `finance`) and takes every screen at 412 × 915 and 1280 × 800. It
runs once on `main` before the first visible change, and again before each pull request that can
change the look. The images go to a folder that git ignores. The owner looks at them side by side.
Only problems the owner names are written to `verification.md`.

Screens: sign-in, register, confirm, dashboard, plan, commitments (list, new, detail), transfers,
settings (accounts, categories, data).

## R16. Records and entry file (FR-022 to FR-025)

**Decision.**

- `PROMOTE.md`: decisions of 2026-12-16 (drop-down list and date field are covered by `.field`;
  table and dialog stay here, because promotion counts products and one of three uses them), the
  card pattern assessed by the same rule, the "Open gate" section replaced, the two open upstream
  topics, and the registration in `CONSUMERS.md` due once this repository is public.
- A root `AGENTS.md` names the constitution, the specification-first workflow and the commands
  for the checks, and links to them without repeating them. A one-line `CLAUDE.md` points to
  `AGENTS.md`, because Claude Code reads that name. `apps/web/AGENTS.md` (written by Next.js)
  stays as it is.
