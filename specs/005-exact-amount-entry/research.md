# Research: Store Typed Amounts Exactly as Meant

All decisions were checked against the code on 2026-12-17. The reading
rules were tried out in a prototype outside the repository: every example of the
specification gave the stated result, and 5,891 amounts from 0,00 € to 999.999.999,99 € were
read back without an error, typed and pasted.

## R1. Where the reading rule lives

- **Decision**: `packages/core/src/money/amount-text.ts`.
- **Rationale**: It decides which amount is meant. Article VI forbids such rules in React components. A later iOS app needs the same rule, and `core` is where Article III enforces test-first and 90% coverage.
- **Alternatives considered**: a helper in `apps/web` (not testable under the coverage floor, not reusable); reading the text on the server (the field behaviour is needed in the browser anyway, and the wire format would change).

## R2. How text becomes cents

- **Decision**: Match the text against the few permitted forms, then join whole and decimal digits to a `bigint`. Everything that does not match is refused with a reason.
- **Rationale**: No floating point (Article II), no rounding, no partial reading. A list of what is allowed is safe by default; a list of what is forbidden is not.
- **Alternatives considered**: repairing the current expression by removing points first (turns `12.50` into 1.250,00 €, still rounds and still accepts `12abc`); a library for number input (new dependency, needs a decision record, brings its own idea of rounding).

## R3. Telling typed from pasted text

- **Decision**: Compare the field before and after each input. If exactly one character was added, it was typed. If more than one was added, the whole text is treated as pasted.
- **Rationale**: It works the same for paste, dictation, automatic filling and phone keyboards, and it is a pure function that can be tested without a browser.
- **Alternatives considered**: the paste event (misses dictation and automatic filling); the browser's input type (not reliable on all phone keyboards); key events (not sent by many phone keyboards).
- **Consequence for tests**: Playwright's `fill` counts as pasted. Typing has to be tested with key presses.

## R4. Keeping the cursor in place

- **Decision**: `AmountField` remembers the cursor position at each input and restores it when the shown text differs from what the browser had entered.
- **Rationale**: React moves the cursor to the end when it sets a different value. Typing a point in the middle of a number would then continue in the wrong place, which could produce a wrong amount.
- **Alternatives considered**: an input without React control (harder to clear and prefill); accepting the jump (dangerous for amounts).

## R5. Upper limit on the server

- **Decision**: A new `chargeAmountSchema` = `moneySchema` plus the limit from `core`. `commitments.create`, `amounts.add`, `amounts.update` and `overrides.set` use it. `moneySchema` stays as it is.
- **Rationale**: Other clients can call the server directly, so the limit must not exist in the browser only. An existing test reads `9007199254740993` through `moneySchema` to prove that large figures survive exactly. Putting the limit there would force a change to that test, which Article IX does not allow.
- **Alternatives considered**: a limit in the database (a migration without need); browser only (incomplete).

## R6. How an amount is edited

- **Decision**: An "Edit" button per entry in the amount history opens the existing `Modal` with the date from which the amount applies and a prefilled `AmountField`. Saving calls `amounts.update` with the new amount only.
- **Rationale**: Renaming accounts and categories already works this way. `Modal` brings keyboard handling, Escape and the return of focus. A row in the history has no room for a form on a phone. The procedure exists and changes exactly one entry; without a date in the request, the date stays.
- **Alternatives considered**: a form inside the row (no room, own focus handling); delete and add again (refused for the only amount, and a moment without an amount).

## R7. Missing test for `amounts.update`

- **Finding**: Feature 001 marks the tests for `amounts.update` as done (T134), and the header of `amounts.test.ts` names it, but the file contains none. No screen has used the procedure so far.
- **Decision**: Add them before the dialog: the figure changes, date and other entries stay, another workspace's amount is not found.

## R8. Amounts with a sign

- **Finding**: The app shows amounts with a sign, for example `-950,00 €` for an expense. Success criterion SC-003 demanded that every shown amount can be pasted back, while FR-006 refuses negative amounts. Both cannot be true.
- **Decision**: SC-003 applies to the figure without its sign. A pasted `-950,00 €` is refused with the message for negative amounts. The specification was adjusted and needs the owner's approval together with this plan.
- **Alternatives considered**: ignoring a pasted minus sign (contradicts feature 001, FR-020, and would turn a credit on a bank statement into a charge without a word).

## R9. When messages appear

- **Decision**: On saving. The message disappears as soon as the text changes. The buttons of the two forms on the detail page are no longer disabled for an empty amount, because the message for a missing amount could never appear otherwise.
- **Rationale**: A message while typing would appear for every unfinished amount, for example after `12,`.

## Found along the way, not part of this feature

- The amount history shows every amount as an expense. The salary appears there as `-3.000,00 €`.
- `assertChargeAmount` in `core` and the error `NEGATIVE_AMOUNT` are not used by any procedure. Negative amounts are refused by `moneySchema` and by the database.
