import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

/**
 * The checks in front of a release (feature 012, T032: FR-014, FR-015, FR-020). GitHub is a small
 * server here, which answers like its interface for commits and checks.
 */
const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const script = join(repo, "scripts", "release-guard.mjs");
const SHA = "a".repeat(64);
const OTHER_SHA = "b".repeat(64);

const ruleset = JSON.parse(
  readFileSync(join(repo, "specs/012-hosting/feature-branches-ruleset.json"), "utf8"),
) as {
  rules: {
    type: string;
    parameters?: { required_status_checks?: { context: string }[] };
  }[];
};
const REQUIRED = ruleset.rules
  .flatMap((rule) => rule.parameters?.required_status_checks ?? [])
  .map(({ context }) => context);

interface Check {
  name: string;
  status: string;
  conclusion: string | null;
  app: { slug: string };
}
const green = (name: string): Check => ({
  name,
  status: "completed",
  conclusion: "success",
  app: { slug: "github-actions" },
});

const point = (number: number) => ({
  point: `Point number ${String(number)}.`,
  settled: false as boolean,
  record: null as string | null,
});
const IN_FORCE = { inForce: true, beforeOpening: [1, 2, 3, 4, 5].map(point) };
const ENDED = {
  inForce: false,
  beforeOpening: [1, 2, 3, 4, 5].map((number) => ({
    ...point(number),
    settled: true,
    record: "README.md",
  })),
};

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const undo of cleanup.splice(0)) undo();
});

interface Situation {
  ref?: string;
  latest?: string;
  checks?: Check[];
  registration?: string;
  /** Text, so that a broken file can be tested. `null`: there is no file. */
  exception?: string | null;
  githubDown?: boolean;
}

async function guard(situation: Situation = {}) {
  const checks = situation.checks ?? REQUIRED.map(green);
  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://github.test");
    response.setHeader("content-type", "application/json");
    if (situation.githubDown) {
      response.statusCode = 503;
      response.end("{}");
    } else if (url.pathname === "/repos/owner/app/commits/main") {
      response.end(JSON.stringify({ sha: situation.latest ?? SHA }));
    } else if (url.pathname === `/repos/owner/app/commits/${SHA}/check-runs`) {
      const size = Number(url.searchParams.get("per_page") ?? 30);
      const start = (Number(url.searchParams.get("page") ?? 1) - 1) * size;
      response.end(
        JSON.stringify({
          total_count: checks.length,
          check_runs: checks.slice(start, start + size),
        }),
      );
    } else {
      response.statusCode = 404;
      response.end("{}");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  cleanup.push(() => server.close());

  const folder = mkdtempSync(join(tmpdir(), "release-guard-"));
  cleanup.push(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const exception = join(folder, "exception.json");
  const text = situation.exception === undefined ? JSON.stringify(IN_FORCE) : situation.exception;
  if (text !== null) writeFileSync(exception, text);
  const output = join(folder, "output");
  writeFileSync(output, "");

  const child = spawn("node", [script, "--exception", exception], {
    cwd: repo,
    env: {
      PATH: process.env.PATH,
      GITHUB_API_URL: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
      GITHUB_REPOSITORY: "owner/app",
      GITHUB_REF: situation.ref ?? "refs/heads/main",
      GITHUB_SHA: SHA,
      GITHUB_OUTPUT: output,
      GITHUB_TOKEN: "token-for-the-test",
      ...(situation.registration === undefined
        ? {}
        : { REGISTRATION_OPEN: situation.registration }),
    },
  });
  let printed = "";
  child.stdout.on("data", (chunk: Buffer) => (printed += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (printed += chunk.toString()));
  const status = await new Promise<number | null>((resolve) => child.on("close", resolve));
  return { status, text: printed, output: readFileSync(output, "utf8") };
}

describe("release guard: version", () => {
  it("lets the latest main with 12 green checks through, with a closed registration", async () => {
    const { status, output } = await guard();
    expect(REQUIRED).toHaveLength(12);
    expect(status).toBe(0);
    expect(output).toBe("registration=false\n");
  });

  it.each(["refs/heads/feature/012-hosting", "refs/tags/main", "refs/pull/1/merge"])(
    "refuses %s",
    async (ref) => {
      const { status, text, output } = await guard({ ref });
      expect(status).toBe(1);
      expect(text).toContain("only from main");
      expect(output).toBe("");
    },
  );

  it("refuses a version that is no longer the latest, for example when an old run is repeated", async () => {
    const { status, text } = await guard({ latest: OTHER_SHA });
    expect(status).toBe(1);
    expect(text).toContain("not the latest");
  });

  it("stops when GitHub does not answer", async () => {
    const { status, text } = await guard({ githubDown: true });
    expect(status).toBe(1);
    expect(text).toContain("503");
  });
});

describe("release guard: checks", () => {
  const replace = (name: string, change: Partial<Check>) =>
    REQUIRED.map((required) =>
      required === name ? { ...green(required), ...change } : green(required),
    );

  it.each(["failure", "cancelled", "skipped", "neutral", "timed_out"])(
    "refuses a check that ended with %s, and names it",
    async (conclusion) => {
      const { status, text } = await guard({ checks: replace("Type check", { conclusion }) });
      expect(status).toBe(1);
      expect(text).toContain("Type check");
      expect(text).not.toContain("Code check");
    },
  );

  it("refuses a check that is still running", async () => {
    const { status, text } = await guard({
      checks: replace("Formatting", { status: "in_progress", conclusion: null }),
    });
    expect(status).toBe(1);
    expect(text).toContain("Formatting");
    expect(text).toContain("not finished");
  });

  it("refuses a check that is missing", async () => {
    const { status, text } = await guard({
      checks: REQUIRED.filter((name) => name !== "Dependency vulnerability scan").map(green),
    });
    expect(status).toBe(1);
    expect(text).toContain("Dependency vulnerability scan");
  });

  it("does not accept a check with the same name from another app", async () => {
    const { status } = await guard({ checks: replace("Type check", { app: { slug: "other" } }) });
    expect(status).toBe(1);
  });

  it("refuses when one of two runs of the same check is red", async () => {
    const { status } = await guard({
      checks: [...REQUIRED.map(green), { ...green("Type check"), conclusion: "failure" }],
    });
    expect(status).toBe(1);
  });

  it("ignores other checks, and reads more than one page", async () => {
    const others = Array.from({ length: 120 }, (_, index) => ({
      ...green(`Other ${String(index)}`),
      conclusion: "failure",
    }));
    expect((await guard({ checks: [...others, ...REQUIRED.map(green)] })).status).toBe(0);
  });

  it("knows exactly the jobs of ci.yml", () => {
    const ci = readFileSync(join(repo, ".github/workflows/ci.yml"), "utf8");
    const jobs = [...ci.matchAll(/^ {4}name: (.+)$/gm)]
      .map((match) => match[1])
      .filter((name) => name !== "${{ matrix.name }}");
    const matrix = [...ci.matchAll(/^ {10}- name: (.+)\n {12}command:/gm)].map((match) => match[1]);
    expect([...jobs, ...matrix].sort()).toEqual([...REQUIRED].sort());
  });
});

describe("release guard: registration", () => {
  it.each(["false", "", "TRUE", "yes", " true"])(
    'keeps the registration closed for "%s"',
    async (registration) => {
      const { status, output } = await guard({ registration });
      expect(status).toBe(0);
      expect(output).toBe("registration=false\n");
    },
  );

  it("stops with all five points while the exception is in force", async () => {
    const { status, text, output } = await guard({ registration: "true" });
    expect(status).toBe(1);
    expect(text).toContain("only for the owner's household");
    for (const { point: words } of IN_FORCE.beforeOpening) expect(text).toContain(words);
    expect(output).toBe("");
  });

  it.each([
    ["missing", null],
    ["broken", "{"],
    ["empty", "{}"],
    ["not an object", "null"],
    ["with a word instead of false", JSON.stringify({ ...ENDED, inForce: "false" })],
  ])("treats a file that is %s as an exception in force", async (_, exception) => {
    const { status, text } = await guard({ registration: "true", exception });
    expect(status).toBe(1);
    expect(text).toContain("decisions/0016-household-exception.md");
  });

  it("stops when the exception has ended but a point is open, and names only this point", async () => {
    const [first, ...rest] = ENDED.beforeOpening;
    const exception = JSON.stringify({
      ...ENDED,
      beforeOpening: [{ ...first, settled: false }, ...rest],
    });
    const { status, text } = await guard({ registration: "true", exception });
    expect(status).toBe(1);
    expect(text).toContain("Point number 1.");
    expect(text).not.toContain("Point number 2.");
  });

  it.each([null, "docs/does-not-exist.md", "../outside.md", "docs"])(
    "stops when the record of a settled point is %s",
    async (record) => {
      const [first, ...rest] = ENDED.beforeOpening;
      const exception = JSON.stringify({
        ...ENDED,
        beforeOpening: [{ ...first, record }, ...rest],
      });
      const { status, text } = await guard({ registration: "true", exception });
      expect(status).toBe(1);
      expect(text).toContain("Point number 1.");
    },
  );

  it("stops when points were removed from the list", async () => {
    const exception = JSON.stringify({ ...ENDED, beforeOpening: ENDED.beforeOpening.slice(1) });
    expect((await guard({ registration: "true", exception })).status).toBe(1);
  });

  it("opens when the exception has ended and every point is settled and recorded", async () => {
    const { status, output } = await guard({
      registration: "true",
      exception: JSON.stringify(ENDED),
    });
    expect(status).toBe(0);
    expect(output).toBe("registration=true\n");
  });
});
