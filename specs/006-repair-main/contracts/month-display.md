# Contract: What the Pages Show for a Month

Applies to the dashboard, the monthly plan and the transfers page.

## States

| State | Month name | Status line | Figures |
|---|---|---|---|
| Loading | Selected month | "Wird geladen …" | None |
| Ready | Selected month | Empty | Selected month only |
| Ready, no amounts | Selected month | Empty | As today (empty text or zero) |
| Unavailable, offline | Selected month | "Für diesen Monat liegen keine Offline-Daten vor." | None |
| Unavailable, other reason | Selected month | "Dieser Monat konnte nicht geladen werden." | None |

The status line is a region with `role="status"` that is always part of the page.

## Guarantees

1. Figures appear only if their month and view equal the selection.
2. This holds for every order in which answers arrive.
3. A month loaded in advance appears without the loading line.
4. The scroll position does not change while a month is loading.
5. Leaving the page while a month is loading causes no error.

## Card for the remaining amount

| Remaining | Label | Amount | Colour |
|---|---|---|---|
| 90000 cents | Verfügbar | `900,00 €` | green, as today |
| 0 cents | Verfügbar | `0,00 €` | green, as today |
| -1 cent | Fehlbetrag | `-0,01 €` | red |
| -90000 cents | Fehlbetrag | `-900,00 €` | red, label included |

## Amounts of a commitment

| Direction | Label | Amount |
|---|---|---|
| Income | Einnahme | `+3.000,00 €` |
| Expense | Betrag | `-900,00 €`, as today |
