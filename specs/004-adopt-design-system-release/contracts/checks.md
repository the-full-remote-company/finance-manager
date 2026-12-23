# Contract: `pnpm verify:design`

Serves FR-005 to FR-008 and SC-001, SC-002. Decisions in [research.md](../research.md), R4.

## What it runs

| Run | Folder | What it covers |
|---|---|---|
| 1 | repository root | Every source file of the repository: raw colours, reserved colours, mixed dialects, layer order, primitive tokens |
| 2 | `apps/web` | The same for the app, plus its exact pin |
| 3 | `packages/ui` | The same for the shared components, plus its exact pin |

Each run starts `node apps/web/node_modules/@tfrc/product/bin/tfrc-verify.js --dir <folder>`.
Nothing is downloaded, and no registry is asked.

## When it fails

| Situation | Exit code | Message names |
|---|---|---|
| The design system is not installed (the file above is missing) | 1 | "design system not installed", and that nothing was downloaded |
| A run reports a violation | 1 | The checker's own lines: code, file, line |
| A run reports a warning | 1 | The checker's warning lines, and that warnings fail here (FR-008) |
| A run reports an allowed raw value (`tfrc-allow-raw`) | 1 | The allowed value, and that FR-005 forbids exceptions |
| A run ends with a usage error | 1 | The checker's output |
| All three runs are clean | 0 | One line per run |

## In CI

The job **"Design system contract"** in `.github/workflows/ci.yml`:

1. `pnpm install --frozen-lockfile`
2. `pnpm verify:design`
3. `pnpm verify:design-system` (no copied CSS, and every listed class exists, research R6)

The job runs on every pull request and on `main`, independently of the other jobs. That is
already the case since feature 006 (FR-009). No step uses `npx`, `npm exec`, `dlx` or `npm view`.

## Expected results

| When | `verify:design` | Style check |
|---|---|---|
| Today | not present; the checker reports 6 violations and 1 warning | 77 findings |
| After pull request 2 | 0 violations, 0 warnings, 0 allowed values | 77 minus those fixed in the top bar (12) = 65 |
| After pull request 3 | unchanged | 0 |

## Proof that it fails (SC-002)

- Fixtures for the script: a raw colour, a primitive token (warning), an allowed raw value, and a
  missing installation. Each must fail, and a clean copy must pass.
- One trial pull request on GitHub with a raw colour, and one with `var(--product-capital)`.
  Each must show a red "Design system contract". Opened as drafts with the owner's go-ahead,
  then closed without merging.
