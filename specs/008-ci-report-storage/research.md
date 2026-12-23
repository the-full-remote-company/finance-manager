# Research: Keep test reports within the free storage

## R1. Where the period is set

**Decision**: `retention-days: 3` on the upload step.

**Rationale**: It stands next to the upload and is reviewed like code. The action allows 1 to 90 days.

**Alternatives considered**: The setting of the repository (90 days today). It would also shorten how
long the logs of all runs are kept, and nobody sees it in the code.

## R2. What `continue-on-error` does here

**Decision**: Set it on the upload step only.

**Rationale**: The step has the condition `failure()`, so an earlier step has already failed and the
job is red. The setting cannot turn it green. It only prevents a refused upload from being counted
as another failed step.

**Alternatives considered**: Leaving it out. The result of the job would be the same, but the
misleading second error would stay. Setting it on the job is forbidden (Article IX).

## R3. Making the reports smaller

**Decision**: No change to `playwright.config.ts`.

**Rationale**: Traces are recorded for failed tests only, videos and screenshots are off. The size
follows the number of failures. Contents of 11 local traces of 2026-12-18, 24.6 MB: pictures 38%,
typefaces 37%, scripts 15%, the rest 10%.

**Alternatives considered**: Traces without pictures save about a third, but the course of a failed
test can no longer be watched. Screenshots on failure would add files.

## R4. How to prove it

**Decision**: A temporary workflow on a trial branch, with the upload step copied from `ci.yml` and
two small jobs that fail on purpose. One uploads normally. The other uses a report name that the
action rejects, which stands for a refused upload.

**Rationale**: It takes about a minute instead of 20 and stores a few bytes. It is never merged.

**Alternatives considered**: Breaking a real test in `ci.yml`: 20 minutes, and a refused upload could
not be produced. A local check that reads the YAML would only repeat the settings, not prove what
GitHub does with them.
