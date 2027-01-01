#!/usr/bin/env node
/**
 * Builds the app the way Vercel does and fails if the password library is
 * missing from the result (feature 012, FR-005).
 *
 * Why this exists: Vercel copies only the files that the app is seen to use.
 * `next.config.ts` keeps `@node-rs/argon2` out of the bundle, because its
 * binary cannot be bundled. Without a direct dependency in `apps/web`, the
 * library was left out, the build was green, and every request to the server
 * failed with 500. The self-hosted build does not show this.
 *
 * No account is needed. `--output <folder>` checks a finished build only.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const given = process.argv.indexOf("--output");
const output = given === -1 ? join(root, ".vercel", "output") : process.argv[given + 1];

/** Vercel runs the functions on Linux with x64, whatever builds them. */
const REQUIRED = [
  { name: "@node-rs/argon2", pattern: /\/@node-rs\/argon2\/index\.js$/ },
  { name: "its Linux binary", pattern: /argon2\.linux-x64-gnu\.node$/ },
];

function fail(message) {
  console.error(message);
  process.exit(1);
}

function build() {
  // The settings that Vercel keeps for a project. Written only if the folder is
  // not connected to a project, so that `vercel build` needs no account.
  const settings = join(root, ".vercel", "project.json");
  if (!existsSync(settings)) {
    mkdirSync(dirname(settings), { recursive: true });
    writeFileSync(
      settings,
      JSON.stringify({
        projectId: "prj_local",
        orgId: "team_local",
        settings: { framework: "nextjs", rootDirectory: "apps/web", nodeVersion: "22.x" },
      }),
    );
  }
  const result = spawnSync("pnpm", ["run", "vercel", "build", "--prod", "--yes"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, VERCEL_TELEMETRY_DISABLED: "1" },
  });
  if (result.status !== 0) fail("The build for Vercel failed.");
}

/** Every file of a function: those in its folder, and those it only refers to. */
function filesOf(functionFolder) {
  const files = readdirSync(functionFolder, { recursive: true }).map((file) => `/${String(file)}`);
  const config = JSON.parse(readFileSync(join(functionFolder, ".vc-config.json"), "utf8"));
  return [...files, ...Object.keys(config.filePathMap ?? {}).map((file) => `/${file}`)];
}

if (given === -1) build();

const api = join(output ?? "", "functions", "api", "trpc");
const functions = existsSync(api)
  ? readdirSync(api)
      .filter((name) => name.endsWith(".func"))
      .map((name) => join(api, name))
  : [];
if (functions.length === 0) fail(`No server function for /api/trpc in ${String(output)}.`);

const missing = functions.flatMap((folder) => {
  const files = filesOf(folder);
  return REQUIRED.filter(({ pattern }) => !files.some((file) => pattern.test(file))).map(
    ({ name }) => `  - ${relative(output, folder)}: ${name}`,
  );
});
if (missing.length > 0) {
  fail(
    `Missing in the build for Vercel:\n${missing.join("\n")}\n\n` +
      "Every request to the server would fail. `@node-rs/argon2` must be a direct dependency of apps/web.",
  );
}

console.log("The build for Vercel contains the password library.");
