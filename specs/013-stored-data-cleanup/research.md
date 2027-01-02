# Research: Remove old sign-in attempts and browser copies

## R1. Where storing is forbidden

**Decision**: In the headers of `apps/web/next.config.ts`, for all addresses under `/api/`.

**Rationale**: One place covers errors and future addresses, and it works on every host. Tried on
2027-01-02 with the production build of commit `6bfbc9d`, self-hosted: a successful answer, an
answer without permission (401) and an unknown procedure (404) all carried `no-store`. The security
headers of the same file already arrive online, so this one should too. That is an expectation, and
the check after the release proves it (FR-012).

**Alternatives considered**: Setting it in the route of the API, which a second route could forget.
Setting it in `vercel.json`, which works at one provider only.

## R2. Removing copies that the browser already has

**Decision**: The answer to sign-out, to account deletion and to a question for a session that does not
exist carries `Clear-Site-Data: "cache"`.

**Rationale**: A page cannot list or delete the browser's own copies, only the server can ask for it.
Tried in Chromium: the copies are gone, also when the answer passes through the service worker. The
offline copy is not covered by it, so the app keeps deleting that itself.

Support according to MDN's compatibility data, read on 2027-01-02: Chrome, Safari from 17, Firefox
from 138. For Chrome it notes that the header "may cause seconds-long hangs", so the time is measured.

**The cookie is not cleared for a missing session.** A slow answer could arrive after the person has
signed in again and would sign them out.

**Alternatives considered**: Only forbidding storage from now on. Copies from before would stay. The
value `"storage"` would also delete the chosen view and remove the service worker.

## R3. When old counts are deleted

**Decision**: Directly after each count, in a savepoint, for counts older than one hour.

**Rationale**: The limit looks at 15 minutes, so one hour can never end a running lock. The period is a
setting (`AUTH_WINDOW_MINUTES`), so the code uses the longer of one hour and that period. Account
deletion runs in a transaction, and in PostgreSQL a failed statement spoils the whole transaction. The
savepoint keeps the failure separate.

**Alternatives considered**: A timer, rejected with the specification. Deleting only now and then saves a
query on a nearly empty table and makes the result unpredictable.

## R4. An update that is still running

**Decision**: The service worker counts successful changes. It keeps the number with each request and
discards the answer if the number is different when the answer should be stored, and once more after
storing.

**Rationale**: The offline copy is refreshed in the background. Without this, an answer from before
sign-out could write it again. The same gap exists today after an edit, where it shows old amounts, and
is closed by the same lines. For a missing session no protection is needed, because the server
refuses these answers and refused answers are never stored.

## R5. How the browser's own storage is tested

**Decision**: The test asks the browser for an answer with `cache: "only-if-cached"`, which never uses the
network.

**Rationale**: Tried in Chromium: it finds an answer with the setting of the online app, and also one
without any setting, as the self-hosted app sends it today. So the test fails before the correction on both.
