# Contract: Checks in a Pull Request

## Jobs that replace "Type check, lint, format"

| Name | Command | Expected after this feature |
|---|---|---|
| Type check | `pnpm typecheck` | green |
| Code check | `pnpm lint:code` (ESLint and package boundaries) | green |
| Style check | `pnpm lint:styles` | red, 77 findings, until 004 |
| Formatting | `pnpm format` | green |
| Container image pins | `pnpm verify:image-pins` | green |

- Each job runs and reports, whatever the others do.
- No job may fail without turning red (`continue-on-error` stays forbidden).
- `pnpm lint` and `pnpm verify` keep their meaning for local use.

## Other checks

| Name | Expected after this feature |
|---|---|
| Dependency vulnerability scan | green, threshold `moderate` unchanged |
| End-to-end and accessibility | red, at most 41 failures, all in `docs/known-e2e-failures.md` |
| The other five | green, as today |
