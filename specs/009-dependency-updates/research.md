# Research: Merge the pending dependency updates

## R1. Where the versions come from

**Decision**: Take the three package files and `pnpm-lock.yaml` from the commit of pull request 2 (`bd34eaf7`).

**Rationale**: It is based on the current `main`, and nine of its checks do not depend on the corrections.
The lockfile is then exactly the one that was tested.

**Alternatives considered**: Installing the versions again. Indirect packages could then get versions
that nobody has checked.

## R2. The outdated call

**Decision**: `createTRPCClient({ router: routerType<AppRouter>(), links })`.

**Rationale**: The package itself names this form as the replacement. The old one is removed in
version 12. The address, the link and the methods stay the same, and the existing unit test of the
client checks GET and POST.

**Alternatives considered**: An exception for the rule is forbidden (Article IX). Keeping tRPC at
11.29 only postpones the change and splits the update.

## R3. The OpenAPI document

**Decision**: Generate it with the new version of the generator.

**Rationale**: The release notes of `trpc-to-openapi` describe the change as a correction: the shared
errors now take their names from the error code. The answers of the app do not come from this
package. It is used only for the document.

**Alternatives considered**: Keeping the old names by hand is forbidden (Article VI).

## R4. Tests

**Decision**: No new test.

**Rationale**: Both causes are already found by a check, and both checks were red. The offline mode,
sign-in and planning are covered by the existing end-to-end tests.
