# Contract: Amount Text

Implemented in `packages/core/src/money/amount-text.ts`. Pure functions without locale
settings of the device, network or React.

## `readAmountText(text)`

Returns either the amount in cents (`bigint`) or a reason. It never throws because of the
text and never returns an approximate amount.

Before reading: non-breaking and narrow spaces count as spaces, outer spaces are removed, and
one euro sign at the start or the end is removed.

| Text | Result |
|---|---|
| `3000` | 300000 |
| `0`, `0,00` | 0 |
| `12,5` | 1250 |
| `3000,00` | 300000 |
| `12.50` | 1250 |
| `3.000` | 300000 |
| `1.234.567,89` | 123456789 |
| `3 000,00` | 300000 |
| ` 3.000,00 € `, `€ 50` | 300000, 5000 |
| `999.999.999,99` | 99999999999 |
| empty, only spaces, `€` | `missing` |
| `-50`, `-950,00 €` (hyphen, minus sign or dash) | `negative` |
| `1.000.000.000` | `tooLarge` |
| `12,345`, `3,000`, `3,00000` | `tooManyDecimals` |
| `,50`, `3,`, `12abc`, `1e5`, `+50`, `0.500`, `1.23.456`, `12.3456`, `3,000.00`, `1 000.50` | `unreadable` |

## `nextAmountText(previous, entered)`

Returns what the field shows after an input.

| Input | Result |
|---|---|
| One character typed: point or comma, no separator in the field yet | A comma at that position |
| One character typed: point or comma, field already contains one | The previous text |
| Any other single character, or a deletion | The entered text |
| Several characters at once, text is readable | The amount as field text, for example `3000,00` |
| Several characters at once, text is not readable | The entered text, unchanged |

Typed key by key from an empty field:

| Keys | Field | Result when saving |
|---|---|---|
| `3456.78` | `3456,78` | 345678 |
| `3.000` | `3,000` | `tooManyDecimals` |
| `3.000,00` | `3,00000` | `tooManyDecimals` |
| `3.00` | `3,00` | 300 |

## `amountText(minor)`

Field text for a stored amount, used to prefill the edit dialog: German notation, no
thousands separator, always two decimals (`300000` → `3000,00`). Produced with
`Intl.NumberFormat` from an exact decimal text, not from a floating point number.

**Guarantee**: `readAmountText(amountText(x)) = x` for every `x` from 0 to the limit.

## `AmountField` (`packages/ui`)

| Aspect | Behaviour |
|---|---|
| Label | Connected to the input |
| Keyboard | Decimal keypad on phones |
| Message | Below the input, announced, connected to it, and the input is marked as invalid |
| Cursor | Stays where the user was typing when the app changes the text |
| Texts | Come from the caller; the component contains no German text and no reading rule |

## Messages

| Reason | Text |
|---|---|
| `missing` | Bitte einen Betrag eingeben, zum Beispiel 1250,50. |
| `negative` | Bitte den Betrag ohne Minuszeichen eingeben, zum Beispiel 50,00. Ob es eine Einnahme oder Ausgabe ist, bestimmt die Richtung. |
| `tooLarge` | Der Betrag ist zu hoch. Möglich sind höchstens 999.999.999,99 €. |
| `tooManyDecimals` | Höchstens zwei Stellen nach dem Komma. Tausender bitte ohne Trennzeichen eingeben, zum Beispiel 3000 oder 3000,50. |
| `unreadable` | Dieser Betrag ist nicht lesbar. Bitte nur Ziffern und ein Komma verwenden, zum Beispiel 1250,50. |
