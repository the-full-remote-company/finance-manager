# 14. The design system's typefaces come from the app itself, through `@fontsource`

Date: 2026-12-18

## Status

Accepted. Specification 004, user story 3 (FR-016, SC-005, research R9).

## Context

Release 1.2.5 of `@tfrc/product` names three typefaces: Bricolage Grotesque 800 for display,
IBM Plex Sans 400, 500, 600 and 700 for the interface, and JetBrains Mono 400 for figures. It
ships no font files. Upstream suggests either `next/font/google` or the `@fontsource` packages.

The app shows none of them today. Its content security policy allows fonts only from its own
address (`font-src 'self'`, `apps/web/proxy.ts`), the app must work offline once visited
(decision record 0006), and new packages are added only with a decision record (research R9).

## Decision

1. **Three packages, pinned exactly** in `apps/web/package.json`:
   `@fontsource/bricolage-grotesque` 5.3.2, `@fontsource/ibm-plex-sans` 5.3.1 and
   `@fontsource/jetbrains-mono` 5.3.1. All three typefaces are under the SIL Open Font Licence
   1.1 (the packages say `OFL-1.1`), which allows bundling and serving them with the app.
2. **One import per weight** at the top of `apps/web/app/globals.css`, directly after the layer
   statement: the six weights above, nothing more. The build copies the files to
   `/_next/static/media/`, so every font comes from the app's own address and the policy stays
   as it is.
3. **Readable while loading.** The packages declare `font-display: swap`, so text appears in the
   fallback typeface first.
4. **Offline.** The service worker pre-caches the build's static files. If the font files are
   not in that list, one cache rule for `/_next/static/media/` is added to `apps/web/sw.ts`.
5. **Checked by a test.** `apps/web/tests/e2e/feature-004-appearance.spec.ts` checks on every page
   that the faces load and that no request goes to a host other than the app.

## Alternatives rejected

- **`next/font/google`.** No new package and good fallback metrics. But every build downloads the
  files from Google, so a build without that network fails, and the build depends on an external
  service.
- **Font files copied into the repository.** No package, but about ten binary files without a
  version and without a way to update them.
- **No typefaces.** The app would keep the system fonts and not look like the design system.

## Consequences

- Three new packages, updated like every other dependency (decision record 0012).
- The first visit loads the font files of the weights a page uses; later visits and offline use
  take them from the cache.
- The packages also contain weights and subsets the app does not import. They are not part of
  the build.
