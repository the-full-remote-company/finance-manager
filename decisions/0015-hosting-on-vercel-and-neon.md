# 15. The app runs on Vercel and its database on Neon, both in Frankfurt

Date: 2027-01-01

## Status

Accepted with the merge of the pull request that adds this record, which only the owner merges.
Specification 012 (FR-017). It answers the question that decision record 0002 left open: where the
managed database runs.

It holds only together with [decision record 0016](0016-household-exception.md), because the two
providers deviate from Articles VII and VIII of the constitution.

## Context

The app has run only on the owner's computer. One household now wants to use it from anywhere. No
computer at home can stay on, and the running costs have to be 0 € (specification 012, FR-003).

Decision record 0002 demands that the record about the managed host states the region, the
dependence on the provider and the cost of leaving.

## Decision

1. **The app runs on Vercel**, on the free plan "Hobby". The server functions run in the region
   `fra1`, Frankfurt (`apps/web/vercel.json`).
2. **The database runs on Neon**, on the free plan, with PostgreSQL 17 in the region AWS
   `eu-central-1`, Frankfurt. The app connects as the role `app`, through Neon's connection pool.
   Database changes and copies use the direct address.
3. **GitHub Actions builds the app and uploads the finished build.** Vercel is not connected to the
   repository. Only the owner starts a release, by hand. A merge puts nothing online.
4. **No other service of the two providers is used**: no sign-in, storage, queue, scheduled job,
   analytics or database driver of theirs. The access stays the standard `pg` driver over TCP
   (decision record 0002).

## Results of the trial

Tried with made-up data on 2027-01-01, with PostgreSQL 17.12. The details are in the
[verification of feature 012](../specs/012-hosting/verification.md).

| Question | Result |
|---|---|
| Are the workspaces separated at Neon, also through the pool (Article I)? | Yes, all 61 isolation tests pass |
| Does the owner role of Neon have the rights that the sign-in needs, and `app` not? | Yes |
| Where do the server functions run? | `fra1` |
| Do creating an account and signing in work? | Yes |
| First page after 11 minutes without use | 1.6 seconds, the limit is 10 (SC-003) |
| First sign-in after it, while the database wakes up | 2.2 seconds |

## Dependence and cost of leaving

| Part | Bound to the provider | To leave |
|---|---|---|
| App | `apps/web/vercel.json`, `scripts/verify-vercel-build.mjs`, the script `vercel` in `package.json` and the release action | Run `pnpm build` and `pnpm start` on any server with Node.js 22. CI proves on every pull request that this works |
| Database | Nothing in the code. Only the address and the password | `pg_dump` and a restore into any PostgreSQL 17, then `create-app-role.sql` |
| Address | The free address belongs to Vercel | The app gets a new address. Everybody signs in again and installs the app again on the phone |
| Money | Nothing. Both plans are free and have no minimum term | A rented server in Germany costs about 15 € a month (specification 012) |

So leaving needs a new server and a new release action, but no change in `packages/`. The move itself
has not been tried. The restore of a copy is tried before real data goes online (FR-010), and it is
the same step.

## Consequences

- **The app can stand still.** When a limit of a free plan is used up, it pauses, possibly until the
  next month. Nothing is charged.
- **The free database can only go back 6 hours.** So a daily encrypted copy on the owner's Mac is
  required before real data goes online (FR-009, FR-010).
- **Going back to an older version is limited.** Vercel's free plan goes back only to the version
  directly before, and that does not undo a database change. So database changes may only add at
  first (README, "Database changes").
- **PostgreSQL stays on version 17 at Neon too.** `pg_dump` 17 refuses a newer server.
- **The repository has to stay public.** Vercel's free plan does not deploy from private repositories
  of an organization. Whether this also holds for an uploaded build was not checked.
- **The Vercel CLI is a tool without a lockfile.** Its version is fixed in `package.json`, but its own
  dependencies are not, and Dependabot does not update it. It only gets the keys that a step needs.
- **No e-mails are sent online.** Registration is closed, so no confirmation is needed.

## Alternatives rejected

- **A rented server at a German provider**, with the app, the database and encrypted copies. It follows
  Article VIII without an exception and stays the way out. Rejected for now because of its cost of
  about 15 € a month, and because the owner would have to maintain the server.
- **A computer at home.** None can stay on.
- **Containers on Azure in Germany.** Also a US company, and the database alone costs money.
- **Connecting Vercel to the repository.** It would put every merge online by itself, against FR-014.
  A report also says that it failed for a repository with SHA-256 commits (research, R1).
