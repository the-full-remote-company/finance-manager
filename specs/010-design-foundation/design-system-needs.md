# What the design system has to provide

Belongs to [spec.md](spec.md), FR-034. Checked on 2026-12-23 against `@tfrc/product` 1.2.5, the latest
release on npm. Contrast is computed from its colour values. Names and exact values are decided in
the design system's repository.

## Required before the first page gets the new look

| # | Need | Today | Used for |
|---|---|---|---|
| 1 | A border value for fields and buttons with at least 3:1 on white and on the page background | `--color-border-strong` reaches 1.80:1 and 1.69:1, fields use `--color-border-subtle` with 1.28:1 | Every field and secondary button (Article IV) |
| 2 | `.field` and `.btn--secondary` use that border | They use the values above | The same |
| 3 | Muted text with at least 4.5:1 | `--color-text-muted` reaches 2.47:1 to 3.02:1 | Subtitles, labels. Already an open topic in `PROMOTE.md` |
| 4 | A soft shadow for raised surfaces | None | Cards without a border |
| 5 | A second, lighter fill of the accent for charts, clearly different from the accent in lightness | None as a semantic value. The brand ramp must not be used directly | Reserves in the summary, the other months in the chart |
| 6 | A neutral fill for the rest of a bar | None as a semantic value | "Verfügbar" in the summary |
| 7 | Vertical inner spacing for `.field textarea` | None. Already an open topic in `PROMOTE.md` | Description of a commitment |

## Not required for this feature

- **Values for a dark look.** None exist. A dark look gets its own specification here once they do.
- **Components.** Card, summary, chart and the others stay in this repository until three products use the same one.

## Also due in the design system's repository

`PROMOTE.md` schedules both for the time when this repository is public, which it is now:

- report the open topics (numbers 1 to 3 and 7),
- register this app in `CONSUMERS.md`, with the version it uses and that it runs the checker in CI.
