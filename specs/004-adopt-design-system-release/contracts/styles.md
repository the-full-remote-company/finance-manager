# Contract: styles of the app

Serves FR-002 to FR-004 and FR-013 to FR-020, FR-027. Decisions in [research.md](../research.md).

## Layer order (FR-004, R2)

`apps/web/app/globals.css` begins with, before any import:

```css
@layer theme, base, components, app, utilities;
```

Every style the app defines lives in `@layer app`. Custom properties are not redefined
anywhere. Effect: the app's styles beat the design system's components, and Tailwind utilities
(today only `sr-only`) beat both.

## Colours (FR-002, FR-003, FR-013, FR-014)

- No hex value, no colour function, no named colour, no `--ramp-*`, no `--product-<hue>` in any
  style of the app.
- Secondary information uses `--color-text-secondary`. `--color-text-muted` is not used by the app,
  and the design system's `.row__s` gets `--color-text-secondary` in `@layer app`.
- The mapping of each value is in [data-model.md](../data-model.md).

## Typefaces (FR-016, R9)

| Token | Family | Weights | Source |
|---|---|---|---|
| `--font-display` | Bricolage Grotesque | 800 | `@fontsource/bricolage-grotesque` |
| `--font-ui` | IBM Plex Sans | 400, 500, 600, 700 | `@fontsource/ibm-plex-sans` |
| `--font-mono` | JetBrains Mono | 400 | `@fontsource/jetbrains-mono` |

- Files are served from `/_next/static/media/` of the app. A page requests nothing from another
  host (checked by an end-to-end test).
- `font-display: swap`: text appears in the fallback first.
- Offline, after one visit, the same typefaces show (the files are in the service worker's cache).

## Fields (FR-017, R10)

- Every `select` and `textarea` sits inside `.field` and gets the design system's field style.
- `.field textarea` has `padding-block: var(--space-2)`, so text does not touch the border.

## Hidden labels (FR-019, R11)

- `globals.css` contains `@source "../../../packages/ui/src";`, so `.sr-only` is generated.
- An element with `sr-only` takes no visible space and stays in the accessibility tree.

## Sizes (FR-018, R12)

A literal is replaced by a token only when value and purpose match (`--space-*`, `--step-*`,
`--radius-*`). No computed value changes.

## Lines at computer width (FR-027, R14)

At 1280 px, no name, label or amount that sits on one line before 004 wraps, is cut off or
overlaps after it. Judged with the screenshots. A fix is a local change that appears in them.

## What may look different (FR-020)

Only what the spec lists under "What the user will see", plus the source line on the transfers
page, which gets the subtitle style (R13). Everything else must look the same in the screenshots,
apart from the typeface.
