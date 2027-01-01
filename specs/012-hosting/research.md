# Research: Put the app online for one household

## R1. How the app gets to Vercel

**Decision**: GitHub Actions builds with the Vercel CLI and uploads the finished build.

**Rationale**: Tried on 2026-12-27 with a temporary deployment: the pages opened and the server
answered from `fra1`. The upload does not contain the repository, so its SHA-256 commits do not matter.
It also makes a release by hand possible, after the checks.

**Alternatives considered**: Connecting Vercel to the repository. It puts merges online by itself, and
a report says that it failed for a SHA-256 repository on GitLab.

## R2. Where the registration flag takes effect

**Decision**: The value is fixed while building, through `env` in `next.config.ts`.

**Rationale**: Tried on 2026-12-27: with the flag off, the build contains only the refusal, and the
code that creates an account is gone. With the flag on, the refusal is gone. So nobody can open the
registration past the release action, not even by a change at Vercel.

**Alternatives considered**: Reading the value while the app runs. A change at Vercel would then
open the registration without the reminder. A paid service for flags is not needed for one flag.

## R3. The password library in the build

**Decision**: `@node-rs/argon2` becomes a direct dependency of `apps/web`.

**Rationale**: Without it, Vercel's build left the library out and every request to the server failed with
500. With it, registration and sign-in worked in the built function with a local database. A
check in CI looks for the library in the build, so the error cannot come back unnoticed.

## R4. Rights of the database roles

**Decision**: The role that runs the database changes needs `BYPASSRLS`. `app` must not have it.

**Rationale**: The sign-in looks up an account through a function that runs with the rights of its
creator. Tried on PostgreSQL 16: without the right, it finds nobody and no one can sign in. Neon says
that roles created in its console have the right. The trial checks it.

## R5. Isolation with Neon's connection pool

**Decision**: The app uses the pooled address.

**Rationale**: The workspace is set per transaction (`packages/db/src/rls.ts`). Neon documents that
this works with its pool. The isolation tests prove it in the trial.

## R6. Creating the account

**Decision**: A command on the owner's computer.

**Alternatives considered**: A list of allowed e-mail addresses needs an e-mail provider for one
single message. Opening the registration for a few minutes contradicts the decision of the owner. A
secret link would be one more way in from the internet.

## R7. Where the copies are

**Decision**: On the owner's Mac, encrypted.

**Alternatives considered**: Files stored by GitHub Actions of a public repository can be downloaded by
other people, so not even encrypted copies belong there. Another storage provider would be a
third processor, and possibly costs.

## R8. Free plans

As of 2026-12-27, from the pages of the providers: Neon gives 1 GB per project, 100 compute hours a month
and 6 hours of going back. When compute or transfer is used up, the project is suspended and nothing is
charged. Vercel's free plan pauses at its limits. It can only go back to the previous version, and it is
for personal or non-commercial use.
