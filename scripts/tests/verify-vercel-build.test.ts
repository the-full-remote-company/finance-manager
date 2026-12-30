import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

/**
 * Proof that the check of the Vercel build fails (feature 012, T006). The fixtures have the layout
 * of a finished build. The real build runs in CI.
 */
const script = join(dirname(fileURLToPath(import.meta.url)), "..", "verify-vercel-build.mjs");
const LIBRARY = "node_modules/.pnpm/a/node_modules/@node-rs/argon2/index.js";
const BINARY =
  "node_modules/.pnpm/b/node_modules/@node-rs/argon2-linux-x64-gnu/argon2.linux-x64-gnu.node";

const fixtures: string[] = [];

afterEach(() => {
  for (const dir of fixtures.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function check(functionName: string, files: readonly string[]) {
  const output = mkdtempSync(join(tmpdir(), "vercel-build-"));
  fixtures.push(output);
  const folder = join(output, "functions", "api", functionName);
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, ".vc-config.json"),
    JSON.stringify({ filePathMap: Object.fromEntries(files.map((file) => [file, file])) }),
  );
  const result = spawnSync("node", [script, "--output", output], { encoding: "utf8" });
  return { status: result.status, text: result.stdout + result.stderr };
}

describe("verify-vercel-build", () => {
  it("passes when the password library and its binary are in the build", () => {
    expect(check("trpc/[trpc].func", [LIBRARY, BINARY]).status).toBe(0);
  });

  it("fails without the library", () => {
    const { status, text } = check("trpc/[trpc].func", ["node_modules/next/index.js"]);
    expect(status).toBe(1);
    expect(text).toContain("@node-rs/argon2");
  });

  it("fails when only the binary for another system is there", () => {
    const { status, text } = check("trpc/[trpc].func", [
      LIBRARY,
      BINARY.replaceAll("linux-x64-gnu", "darwin-arm64"),
    ]);
    expect(status).toBe(1);
    expect(text).toContain("its Linux binary");
  });

  it("fails when the build has no server function", () => {
    expect(check("other.func", [LIBRARY, BINARY]).status).toBe(1);
  });
});
