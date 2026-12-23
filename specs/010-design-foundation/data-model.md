# Data Model: Design Foundation

Nothing new is stored. No table, column or migration changes.

## The twelve months (calculated)

| Field | Meaning | Rule |
|---|---|---|
| `presentation` | `cash` or `smoothed` | As in `dashboard.month` |
| `months` | Exactly 12, the current month first | Always the last twelve plannable months |
| `months[].income` | Income of the month | Equal to `income.total` of `dashboard.month` |
| `months[].combinedTotal` | Expenses with reserves | Equal to `combinedTotal` |
| `months[].remaining` | The rest, negative with a shortfall | Equal to `remaining` |
| `highestMonth` | Month with the largest `combinedTotal` | The first one if several are equal. `null` if all twelve are equal |

A month has a **shortfall** if `remaining` is below zero. The chosen month of the overview is only
highlighted. It does not change these values.

## States of the card

| State | When | What it shows |
|---|---|---|
| Loading | No answer yet | "Wird geladen …", with the height of the chart |
| Ready | Answer for the chosen view | Chart, sentence, list |
| Empty | All twelve have neither income nor expenses | A sentence instead of the chart |
| Not available offline | Request failed, browser offline | A sentence. The rest of the overview works |
| Not available | Request failed otherwise | A sentence. The rest of the overview works |

Answers are filed by view, like the months in `use-month-figures.ts`, so a late answer for the other
view cannot appear in the wrong place. Leaving the overview forgets them. Choosing the view again
after a failure tries again.

## Order of categories and lines

By amount, largest first. Then by name in German order. Then by id. Applies to
`expenseCategories`, `reserveCategories`, their `lines`, and `income.lines`.
