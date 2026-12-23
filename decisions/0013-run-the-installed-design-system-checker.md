# 13. The design system's checker runs from the installed package, and warnings fail it

Date: 2026-12-18

## Status

Accepted. Amends Article V and "Quality gates" of the constitution (version 1.0.0 → 1.1.0).

## Context

Article V and "Quality gates" require that `npx tfrc-verify` passes in CI. That instruction is
unsafe now:

- `npx` runs the command of an installed package if there is one. If there is none, it downloads
  whatever the public registry has under that name and runs it. The design system does not own
  the name `tfrc-verify`, so a stranger can publish it (upstream decision record 0012).
- The CI job "Design system contract" does exactly that: it asks the registry whether a package
  `tfrc-verify` exists and, if it does, runs `npx --yes tfrc-verify`. Today nothing is published
  under that name, so the job prints a message and passes. The checker has never run here.
- Since `@tfrc/product` 1.2.5 (released 2026-12-17), the checker comes with the design system as
  the command `tfrc-verify`. Upstream now tells consumers to run it from a script in
  `package.json`, never through `npx`, `npm exec` or `dlx`.
- The checker reports one kind of finding, `PRIMITIVE_TOKEN`, only as a warning, which does not
  change its exit code. It becomes an error in `@tfrc/foundation` 2.0.0. The checker has no
  option to fail on warnings.

Measured on 2026-12-18 with the checker of release 1.2.5: 6 violations and 1 warning in this
repository, all in the top bar (specification 004, research R3).

## Decision

1. **The checker runs only from the installed design system.** `pnpm verify:design` starts
   `scripts/verify-design.mjs`. The script runs the file
   `apps/web/node_modules/@tfrc/product/bin/tfrc-verify.js` with `node`. If that file is missing,
   the script fails with "design system not installed". It never asks a registry for anything.
2. **It covers the whole repository.** The script runs the checker on the repository root (every
   source file) and on each package that declares `@tfrc/product` (`apps/web` and
   `packages/ui`), because the checker reads exact pins only from the folder it checks.
3. **A warning fails it like a violation.** So does a raw value allowed with `tfrc-allow-raw`.
   The next major release of the design system then brings no surprise.
4. **The constitution says so.** Article V and "Quality gates" name `pnpm verify:design` instead
   of `npx tfrc-verify`. The obligation stays as strict as before, and becomes stricter by
   point 3. Version 1.1.0 (MINOR), because failing on warnings is a new requirement. Nothing
   that was compliant becomes non-compliant.

## Alternatives rejected

- **Keep `npx tfrc-verify`, now that the package brings the command.** With pnpm, the command of
  an indirect dependency is not on the path of the root, so `npx` would still go to the registry.
  The unsafe path stays open as soon as an installation is incomplete.
- **`pnpm exec tfrc-verify`.** It does not download, but it falls back to any command of that
  name on the `PATH`.
- **A script `tfrc-verify` in each package, as upstream suggests.** Files outside the two packages
  would not be checked, and warnings would pass.
- **Wait for `@tfrc/foundation` 2.0.0**, where warnings become errors. It has no date.

## Migration plan

Specification 004, in this order:

1. Pull request 1: this record and the amendment. Nothing else changes.
2. Pull request 2: the release 1.2.5 in both packages, the six raw colours and the warning in the
   top bar replaced by tokens, `scripts/verify-design.mjs` with its tests, and the CI job without
   `npm view` and `npx`. From then on the amended article holds.

Between the two pull requests, CI still runs the old step, which passes without checking
anything, as it has since the beginning.

## Consequences

- The design-system check fails on the first raw colour, reserved colour, mixed dialect, wrong
  layer order, loose version or primitive token, in every pull request.
- `scripts/verify-design-system.mjs` keeps only what the checker does not do: no copied
  design-system CSS, and every class this app uses exists in the installed package.
- On a machine with an extra checkout below the repository root (a worktree in `.claude/`), the
  root run reports that copy's findings as well. CI has no such copy.
