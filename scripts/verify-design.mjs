#!/usr/bin/env node
/**
 * `pnpm verify:design`: the design system's own checker, run from the installed package.
 *
 * Article V and decision record 0013. Contract: specs/004-adopt-design-system-release/contracts/checks.md.
 *
 * - Runs `tfrc-verify` from `apps/web/node_modules/@tfrc/product/bin/tfrc-verify.js`. That file
 *   is the checker of the release this repository pins. Nothing is downloaded and no registry is
 *   asked: no `npx`, `npm exec`, `dlx` or `npm view`. If the file is missing, the run fails.
 *   `@tfrc/product` does not export its bin path, so the file is named directly.
 * - Three runs: the repository root (every source file), `apps/web` and `packages/ui` (their pins;
 *   the root `package.json` declares no `@tfrc/*` dependency).
 * - Fails on a violation or a usage error (the checker's exit code), and also on what the checker
 *   lets pass: a warning (FR-008) and an allowed raw value `tfrc-allow-raw` (FR-005).
 *
 * Options, for the tests in scripts/tests/ only:
 *   --root <dir>      repository to check (default: the folder above this script)
 *   --checker <file>  checker to run (default: the installed one above)
 */

import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RUNS = [".", "apps/web", "packages/ui"];
const INSTALLED_CHECKER = "apps/web/node_modules/@tfrc/product/bin/tfrc-verify.js";

// The checker prints these lines for findings that leave its exit code at 0.
const WARNING_LINE = /^! \d+ warnings?\b/m;
const ALLOWED_LINE = /^! \d+ explicitly-allowed raw values?\b/m;

function option(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith("--")) {
    console.error(`verify:design: ${name} needs a value.`);
    process.exit(1);
  }
  return value;
}

const root = resolve(option("--root") ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
const checker = resolve(root, option("--checker") ?? INSTALLED_CHECKER);

if (!existsSync(checker)) {
  console.error(
    `verify:design failed: design system not installed. ${checker} is missing.\n` +
      "Nothing was downloaded. Run pnpm install, which installs the pinned @tfrc/product and its checker.",
  );
  process.exit(1);
}

let failed = false;
const summary = [];

for (const dir of RUNS) {
  const result = spawnSync(process.execPath, [checker, "--dir", dir], {
    cwd: root,
    encoding: "utf8",
  });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  const reasons = [];

  if (result.error) reasons.push(`the checker could not start: ${result.error.message}`);
  else if (result.status === 1) reasons.push("violations found");
  else if (result.status !== 0) reasons.push(`usage error (exit code ${result.status})`);
  if (WARNING_LINE.test(output)) {
    reasons.push("warnings found; a warning fails here like a violation (FR-008)");
  }
  if (ALLOWED_LINE.test(output)) {
    reasons.push("allowed raw values found; FR-005 allows no exception (tfrc-allow-raw)");
  }

  if (reasons.length > 0) {
    failed = true;
    process.stderr.write(output.endsWith("\n") ? output : `${output}\n`);
    summary.push(`✗ ${dir}: ${reasons.join("; ")}`);
  } else {
    summary.push(`✓ ${dir}: no violations, no warnings, no allowed raw values`);
  }
}

for (const line of summary) (failed ? console.error : console.log)(line);
if (failed) {
  console.error("verify:design failed.");
  process.exit(1);
}
