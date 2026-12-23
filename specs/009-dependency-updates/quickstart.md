# Quickstart: How to prove that it works

Never use the database `finance`. Use a separate one for tests.

1. **Versions (SC-002)**: `git diff bd34eaf7 -- '*package.json' pnpm-lock.yaml` shows no difference.
2. **Outdated call (FR-003)**: `pnpm lint:code` passes, and so does `apps/web/tests/unit/trpc-client.test.ts`.
3. **Document (FR-004)**: `pnpm openapi:check` passes.
4. **Extent (SC-004)**: `git diff --stat origin/main` shows the files named in the plan and nothing else.
5. **Everything (SC-001, SC-003)**: all twelve checks of the pull request are green on GitHub.
