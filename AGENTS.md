# Instructions for agents

A personal finance manager for households: a pnpm monorepo with Next.js, tRPC, Drizzle and
PostgreSQL.

Read these before you change anything. This file only points to them and does not repeat them.

1. **The constitution:** [.specify/memory/constitution.md](.specify/memory/constitution.md). It is
   binding and wins over this file, the README and any code comment. Article IX binds agents.
2. **Specification first.** Every change goes through the Spec Kit steps specify, clarify, plan,
   tasks and implement, each approved by the owner. Bug fixes, CI repairs and documentation
   included. The constitution's "Development Workflow" describes it.
3. **The work in progress** has a folder in [specs/](specs/). Its `spec.md` says whether it is
   approved or implemented, and its `tasks.md` says what is done.
4. **Decisions:** the newest records in [decisions/](decisions/), then [PROMOTE.md](PROMOTE.md)
   for the design system.
5. **Checks:** the section "Quality gates" in [README.md](README.md) lists every command.
   `pnpm verify` runs them all. Known end-to-end failures are listed in
   [docs/known-e2e-failures.md](docs/known-e2e-failures.md).

Never use the owner's database `finance` for tests. Publishing, pushing and merging happen only
with the owner's go-ahead, and only the owner merges.
