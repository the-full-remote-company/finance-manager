#!/usr/bin/env node
/**
 * `pnpm verify:design-system`: the two checks the design system's own checker does not make.
 *
 * The checker itself runs as `pnpm verify:design` (scripts/verify-design.mjs, Article V,
 * decision record 0013). It covers exact pins, one dialect, raw values, reserved colours,
 * layer order and primitive tokens. This script adds:
 *
 *   1. The product package's CSS is not copied, vendored or forked into this repository.
 *   2. Every design-system class this app uses exists in the installed @tfrc/product, so an
 *      upstream rename fails the build instead of a screen.
 *
 * The class list is set from a search of all markup in apps/web/app and packages/ui/src
 * (specs/004-adopt-design-system-release/verification.md, T019). It holds exactly the classes
 * in use, no more.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

/** The classes this app uses. Kept in step with packages/ui/tests/design-system-contract.test.ts. */
const CONSUMED_CLASSES = [
  "amt",
  "amt--gain",
  "amt--loss",
  "btn",
  "btn--block",
  "btn--ghost",
  "btn--primary",
  "btn--secondary",
  "field",
  "list",
  "num",
  "pill",
  "row",
  "row__main",
  "row__s",
  "row__t",
  "seg",
];

// 1. The design system is consumed, never forked: no copy of its CSS lives here.
const vendored = [
  "packages/ui/src/tokens.css",
  "packages/ui/src/components.css",
  "apps/web/app/tfrc.css",
];
for (const candidate of vendored) {
  if (existsSync(join(root, candidate))) {
    failures.push(
      `${candidate} looks like vendored design-system CSS. Import the package instead (Article V).`,
    );
  }
}

// 2. The classes must exist in the installed package, not merely in our list.
// pnpm isolates dependencies per package, so the product CSS lives under the
// consumer's node_modules rather than the workspace root.
const candidates = [
  "node_modules/@tfrc/product/src/components.css",
  "packages/ui/node_modules/@tfrc/product/src/components.css",
  "apps/web/node_modules/@tfrc/product/src/components.css",
].map((candidate) => join(root, candidate));

const installed = candidates.find((candidate) => existsSync(candidate));
if (!installed) {
  failures.push(
    "@tfrc/product is not installed; cannot verify the class contract. Run pnpm install.",
  );
} else {
  const css = readFileSync(installed, "utf8");
  for (const className of CONSUMED_CLASSES) {
    if (!new RegExp(`\\.${className}(?![\\w-])`).test(css)) {
      failures.push(
        `.${className} is used by this app but absent from @tfrc/product. An upstream rename must fail our build, not a screen (Article V).`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error("Design system verification failed:\n");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `Design system verification passed: nothing vendored, ${CONSUMED_CLASSES.length} classes present in @tfrc/product.`,
);
