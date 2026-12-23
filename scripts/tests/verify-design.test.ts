import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

/**
 * Proof that `pnpm verify:design` fails (SC-002, contracts/checks.md "Proof that it fails").
 *
 * Each fixture is a small repository with the layout the script checks (root, apps/web,
 * packages/ui). It is written to a temporary folder outside this repository, so the script's
 * root run never finds the fixtures' raw colours. The real checker of the installed
 * @tfrc/product is used, never a downloaded one.
 */

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const script = join(repo, "scripts", "verify-design.mjs");
const installedChecker = join(repo, "apps/web/node_modules/@tfrc/product/bin/tfrc-verify.js");

const CLEAN_STYLE = "  color: var(--color-text);\n";

// The root run of `pnpm verify:design` reads this file too. These three values are
// therefore put together from parts, so that it finds them only in the fixtures.
const RAW_COLOUR = ["#", "123456"].join("");
const PRIMITIVE_TOKEN = ["var(--product", "capital)"].join("-");
const ALLOW_RAW = ["tfrc", "allow", "raw"].join("-");

const fixtures: string[] = [];

afterEach(() => {
  for (const dir of fixtures.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function write(root: string, file: string, content: string): void {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), content);
}

/** A repository that passes, with `style` as the body of one rule in the app's styles. */
function fixture(style: string = CLEAN_STYLE): string {
  const root = mkdtempSync(join(tmpdir(), "verify-design-"));
  fixtures.push(root);
  const pin = { dependencies: { "@tfrc/product": "1.2.5" } };
  write(root, "package.json", JSON.stringify({ name: "fixture", private: true }));
  write(root, "apps/web/package.json", JSON.stringify({ name: "web", ...pin }));
  write(root, "packages/ui/package.json", JSON.stringify({ name: "ui", ...pin }));
  write(
    root,
    "apps/web/app/globals.css",
    [
      "@layer theme, base, components, app, utilities;",
      '@import "@tfrc/product";',
      "@layer app {",
      ".topbar {",
      style.trimEnd(),
      "}",
      "}",
      "",
    ].join("\n"),
  );
  write(root, "packages/ui/src/index.ts", "export const ui = 1;\n");
  return root;
}

function run(root: string, checker: string = installedChecker) {
  const result = spawnSync(process.execPath, [script, "--root", root, "--checker", checker], {
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe("pnpm verify:design", () => {
  it("passes a clean repository, with one line per run", () => {
    const { status, output } = run(fixture());
    expect(output).toContain("✓ .: no violations");
    expect(output).toContain("✓ apps/web: no violations");
    expect(output).toContain("✓ packages/ui: no violations");
    expect(status).toBe(0);
  });

  it("fails on a raw colour and names it", () => {
    const { status, output } = run(fixture(`  color: ${RAW_COLOUR};\n`));
    expect(output).toContain("RAW_VALUE");
    expect(output).toContain("apps/web/app/globals.css");
    expect(output).toContain("violations found");
    expect(status).toBe(1);
  });

  it("fails on a primitive token, which the checker only warns about", () => {
    const { status, output } = run(fixture(`  background: ${PRIMITIVE_TOKEN};\n`));
    expect(output).toContain("PRIMITIVE_TOKEN");
    expect(output).toContain("a warning fails here like a violation");
    expect(status).toBe(1);
  });

  it("fails on an allowed raw value", () => {
    const { status, output } = run(
      fixture(`  /* ${ALLOW_RAW}: fixture */\n  color: ${RAW_COLOUR};\n`),
    );
    expect(output).toContain("explicitly-allowed raw value");
    expect(output).toContain("FR-005 allows no exception");
    expect(status).toBe(1);
  });

  it("fails when the design system is not installed, without downloading anything", () => {
    const root = fixture();
    const { status, output } = run(root, join(root, "missing", "tfrc-verify.js"));
    expect(output).toContain("design system not installed");
    expect(output).toContain("Nothing was downloaded");
    expect(status).toBe(1);
  });
});
