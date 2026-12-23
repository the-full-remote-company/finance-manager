# Known end-to-end failures

Runs of `pnpm test:e2e` that fail on `main` for a known reason, each solved by another
specification. The list is for readers only: no check reads it, and nothing here makes a failure
acceptable.

State of 2026-12-22, with pull request 3 of feature 007 (the remaining pages on a phone): **none**.
The last seven of the eleven pass since pull request 2.

One test fails now and then, more often when the computer is busy: `us3-offline.spec.ts`, "a save
attempt offline fails immediately with an explanation, and the input is kept". The cause and the
measurements are in the
[verification of feature 007](../specs/007-phone-layout/verification.md), "Findings outside the
spec", 3. It passed in the last complete run. No specification solves it yet.

**Keeping the list current:** compare it with the last run of "End-to-end and accessibility" on
GitHub. Remove what passes. A failure with another cause does not belong here: it is a defect.
