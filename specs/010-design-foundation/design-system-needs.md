# What the design system lacks, and what is used until then

Belongs to [spec.md](spec.md), FR-034 and FR-035. Checked on 2026-12-23 against `@tfrc/product`
1.2.5, the latest release on npm. Contrast is computed from its colour values.

This feature does not wait for the design system. The replacements use only values that exist in
1.2.5, and the images in [preview/](preview/) show them. A trial with them passed
`pnpm verify:design` and `pnpm lint:styles`. Mixed colours did not pass and are not used.

| # | Missing in 1.2.5 | Used until then | Limit of the replacement |
|---|---|---|---|
| 1 | A border for fields and secondary buttons with at least 3:1. `--color-border-strong` reaches 1.80:1 on white | `--color-text-muted`, 3.02:1 on white | Only on white. On the page background it reaches 2.85:1, so `--color-text-secondary` (6.80:1) is used there |
| 2 | `.field` and `.btn--secondary` with such a border | A rule in `apps/web/app/globals.css` that sets number 1 | Has to be checked with every release |
| 3 | Muted text with at least 4.5:1. `--color-text-muted` reaches 2.47:1 to 3.02:1 | `--color-text-secondary`, at least 5.88:1, as today | Subtitles look a little stronger than intended |
| 4 | A soft shadow for cards | A shadow in `--color-border-subtle` | None known |
| 5 | A second, lighter fill of the accent for charts | `--color-accent` at 55 % opacity, only on areas without text | Needs an element of its own for the area |
| 6 | A neutral fill for the rest of a bar | `--color-border-subtle` | None known |
| 7 | Vertical inner spacing for `.field textarea` | A rule in `apps/web/app/globals.css` with an existing spacing value | Has to be checked with every release |

## Later, in the design system's own repository

- Provide numbers 1 to 7. Names and exact values are decided there.
- Register this app in `CONSUMERS.md`, as planned in `PROMOTE.md`.
- Values for a dark look, if one is wanted.

Afterwards this repository takes over the new release in a feature of its own and removes the
replacements.
