# Research: Repair `main`

Measured on 2026-12-17 on `main`. Every decision names the requirement it serves.

## R1. How a page always shows the selected month (FR-001 to FR-005)

**Finding.** All three pages keep one set of figures and replace it with whatever answer arrives
last. The screen never checks which month an answer belongs to. On the transfers page, even the
months that are loaded in advance replace the figures on the screen.

**Decision.** Every answer is filed under its own key (month, plus view where there is one). The
page reads only the entry of the current selection. The result is one of three states: loading,
ready, unavailable. There is no "latest answer" any more, so no order of arrival can matter.

- A month loaded in advance is only filed. If that fails, nothing is recorded.
- A failure is recorded only for a month the user selected, and never replaces figures that exist.
- Selecting a month again after a failure asks for it again.

**Where.** One hook in `apps/web/lib/`, used by all three pages. The filing rules are pure
functions in the same file, so that all orders can be tested without a browser. Moving through the
months uses the functions that already exist in `packages/core`, and the three copies in the pages
are removed.

**Alternatives.**
- *Ignore outdated answers with a flag*, as the existing repair does for transfers. It works, but every page has to get it right separately, and a month that fails to load is shown as blank.
- *Cancel outdated requests.* Months loaded in advance must not be cancelled, so both mechanisms would be needed.
- *A library for loading data.* It would solve this, but a new package needs a decision record, and three pages do not justify it.

## R2. What the page shows while figures are missing (FR-003, FR-004)

**Decision.** One small component, `MonthContent`, wraps the figures on all three pages:

- It contains a status region that is always present, because screen readers do not reliably announce a region that appears together with its text.
- The line uses the existing `.status-banner` style (contrast 9.06:1).
- While loading, the area keeps the height it had before. Otherwise the page would become shorter and the scroll position would jump. The existing test for the position (us3) does not
  protect it today: it stops before scrolling, at category names that are hidden on a phone. This
  feature therefore brings its own test at a computer's width, and the existing one stays as it is
  until the phone layout is repaired.

**Texts.**

| State | Text |
|---|---|
| Loading | "Wird geladen …" |
| Unavailable, device is offline | "Für diesen Monat liegen keine Offline-Daten vor." (exists) |
| Unavailable for another reason | "Dieser Monat konnte nicht geladen werden." |

Today the offline text also appears when the server fails, which is wrong. The browser is only
asked whether it is offline. That answer is reliable, while "online" is not.

## R3. Shortfall (FR-006)

**Finding.** Both pages remove the sign before formatting (`Math.abs`). The word "Fehlbetrag"
exists in the texts but is not used.

**Decision.** One shared formatting function that keeps the sign, replacing the two copies. Income
and expenses are never negative, so they look as before. The label depends on the same sign as the
colour.

**Contrast.** The grey of the card labels only reaches about 2.5:1 on the red card. FR-011 does not
allow that for a new text. On the red card, the label therefore gets the red of the amount
(`--color-danger-fg`, 6.01:1). The other labels stay grey until 004.

## R4. Direction in the amount history (FR-007)

**Decision.** The stored direction of the commitment is used, not the one currently chosen in the
form. Otherwise, the history would change before anything is saved.

An income gets the label "Einnahme", as in the list. An expense keeps "Betrag", because the
specification does not name a change there.

## R5. Deadline and description in the list (FR-009, FR-011)

**Finding.** The existing repair uses `.cl-sub`. That style has a contrast of 3.02:1 and cuts off
long texts, so a description of up to 2,000 characters could only be read with a mouse.

**Decision.** A new app style `.cl-detail` next to `.cl-sub`: the same size, the colour
`--color-text-secondary` (7.21:1, and 6.38:1 under the mouse pointer), with line breaks, also within
very long words. It uses design system values only. The `.cl-*` group is already recorded in
`PROMOTE.md`.

The date is formatted in UTC like on the edit page, so that it cannot move by a day.

## R6. The finding of the code check (FR-014)

**Finding.** The function that counts password attempts declares that it needs a database
connection but receives a transaction when an account is deleted.

**Checked whether this is more than a wrong type**: a refused deletion could have undone the
counting. It does not. In a trial with 12 wrong passwords, 10 were refused and the 11th and 12th
were blocked.

**Decision.** The declared type is corrected, as in the existing repair. Behaviour does not change.
Since no test covers the limit when deleting an account, one is added.

## R7. Vulnerabilities (FR-012, FR-013)

| Package | Today | New | How |
|---|---|---|---|
| cross-spawn | 7.0.6 | 7.1.2 | Newer version within the allowed range (`pnpm update -r cross-spawn`) |
| minimatch | 11.0.5 | 11.0.10 | Forced version, as today |
| semver | 7.8.5 | 7.8.6 | Forced version, because one package demands 7.8.5 exactly |
| vite | 8.3.5 | 8.3.8 | Forced version, as today |

**Checked** in a separate copy on 2026-12-17: with exactly these four versions, the scan reports 0
vulnerabilities at the same threshold. All other packages that change belong to vite.

**Deviation from the existing repair.** It uses minimatch 11.0.13, which is only five days old. Our
own rule (ADR 0012) is to wait seven days. 11.0.10 contains the fix and is the version of the open
update request.

Two open update requests (cross-spawn and minimatch) become unnecessary. Closing them is the
owner's decision. No decision record is needed, because no package is added or removed.

## R8. Separate results for the checks (FR-016)

**Decision.** The job "Type check, lint, format" becomes five jobs: type check, code check, style
check, formatting, container image pins. The last one is also hidden behind the style check today.

- They run as one matrix in which a failure does not stop the others.
- A new script `lint:code` runs the code check without the style check. `pnpm lint` still runs both.
- No check is removed and no threshold is changed. GitHub does not enforce any check name in this repository today, so nothing breaks through the new names.

**Cost.** Every pull request uses a few more minutes of computing time, because each job installs
the packages itself.

**Alternative.** One job whose steps all run. It costs less, but in the pull request there would
still be one red check for everything.

## R9. Formatting (FR-015)

**Decision.** The 22 files are formatted in a pull request of their own, and first, so that the
later changes can be read easily. Proof that nothing changes: each file is compiled before and
after, and the results must be identical.

On a computer with other worktrees under `.claude/worktrees/`, the formatting check also reads
those. GitHub is not affected. An exemption is ruled out by FR-015.

## R10. Tests that look for old screens (FR-017, FR-019)

The test changes of the existing repair were read line by line:

| Change | Verdict |
|---|---|
| us2: looks for the card instead of the table row | Accepted. Category, account, name and rhythm are still checked |
| us7, us9: looks for the message of the form only | Accepted. Next.js adds an empty second alert |
| us8: month name, row of the category, field in the right section | Accepted, and more exact than before |
| us6, feature 003: waits until the category is saved | Accepted |
| us6: late neighbouring month | Replaced by new tests for all three pages |

## R11. List of remaining failures (FR-018)

**Decision.** `docs/known-e2e-failures.md`, linked in the README: test, size, cause, and the
specification that solves it. It is written from the last run on GitHub, and 004 and the phone layout
must shorten it. It is only a list for readers. The checks do not use it, because a list of permitted
failures would weaken them.

## R12. Use of the existing repair (FR-020)

| Part | Use |
|---|---|
| Type correction, dashboard title, test changes | Taken over after the check above |
| Package versions | Taken over, except for minimatch |
| Deadline and description | Replaced (R5) |
| Transfers page and its test | Replaced (R1) |

Nothing is merged from that branch. The worktree stays untouched, and the owner decides about it
afterwards.
