import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

/** The parts of the release action (feature 012, T033: FR-001, FR-002, FR-014 to FR-016). */
const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("release: addresses of the database", () => {
  const OWNER =
    "postgresql://neondb_owner:made-up-key@ep-made-up-123.eu-central-1.aws.neon.tech/neondb?sslmode=require";
  const address = (which: string, env: Record<string, string> = {}) => {
    const result = spawnSync("node", [join(repo, "scripts/release/address.mjs"), which], {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        DATABASE_URL_OWNER: OWNER,
        APP_DB_PASSWORD: "made-up/password",
        ...env,
      },
    });
    return { status: result.status, out: result.stdout.trim(), all: result.stdout + result.stderr };
  };

  it("gives the owner the direct address, with a checked certificate", () => {
    const url = new URL(address("owner").out);
    expect(url.hostname).toBe("ep-made-up-123.eu-central-1.aws.neon.tech");
    expect(url.username).toBe("neondb_owner");
    expect(url.searchParams.get("sslmode")).toBe("verify-full");
  });

  it("gives the app the pooled address and the restricted role", () => {
    const { out } = address("app");
    const url = new URL(out);
    expect(url.hostname).toBe("ep-made-up-123-pooler.eu-central-1.aws.neon.tech");
    expect(url.username).toBe("app");
    expect(decodeURIComponent(url.password)).toBe("made-up/password");
    expect(url.pathname).toBe("/neondb");
    expect(url.searchParams.get("sslmode")).toBe("verify-full");
    expect(out).not.toContain("made-up-key");
  });

  it("hides every part in the log", () => {
    const { out } = address("mask");
    for (const part of [
      "made-up-key",
      "made-up/password",
      "made-up%2Fpassword",
      "ep-made-up-123",
    ]) {
      expect(out.split("\n")).toContain(`::add-mask::${part}`);
    }
    expect(out).toContain(`::add-mask::${address("app").out}`);
    expect(out).toContain(`::add-mask::${address("owner").out}`);
  });

  it.each([
    ["missing", ""],
    ["no address", "made-up-key"],
    ["pooled", OWNER.replace("-123.", "-123-pooler.")],
    ["not at Neon", OWNER.replace("neon.tech", "example.test")],
    ["not in Frankfurt", OWNER.replace("eu-central-1", "us-east-1")],
  ])("refuses an address that is %s, without showing it", (_, value) => {
    const { status, all } = address("mask", { DATABASE_URL_OWNER: value });
    expect(status).toBe(1);
    expect(all).not.toContain("made-up-key");
  });

  it("refuses a missing password of the app", () => {
    expect(address("app", { APP_DB_PASSWORD: "" }).status).toBe(1);
  });
});

describe("release: test of the online app", () => {
  const cleanup: (() => void)[] = [];
  afterEach(() => {
    for (const undo of cleanup.splice(0)) undo();
  });

  const page = (body: string) => ({ status: 200, body: `<html lang="de">${body}</html>` });
  const refusal = JSON.stringify({ error: { data: { appCode: "REGISTRATION_CLOSED" } } });
  const invalid = JSON.stringify({ error: { data: { code: "BAD_REQUEST" } } });
  interface Answer {
    status: number;
    body: string;
    region?: string;
    cacheControl?: string;
  }

  const CLOSED: Record<string, Answer> = {
    "/_next/static/build-1/_buildManifest.js": { status: 200, body: "" },
    "/sign-in": page("Anmelden"),
    "/api/trpc/auth.session": { status: 200, body: '{"result":{"data":null}}' },
    "/api/trpc/auth.register": { status: 403, body: refusal },
  };
  const OPEN = {
    ...CLOSED,
    "/sign-in": page('<a href="/register">Registrieren</a>'),
    "/api/trpc/auth.register": { status: 400, body: invalid },
  };

  async function check(answers: Record<string, Answer>, env: Record<string, string> = {}) {
    const requests: { path: string; body: string }[] = [];
    const server = createServer((request: IncomingMessage, response) => {
      const path = new URL(request.url ?? "/", "http://app.test").pathname;
      let body = "";
      request.on("data", (chunk: Buffer) => (body += chunk.toString()));
      request.on("end", () => {
        requests.push({ path, body });
        const answer = answers[path] ?? { status: 404, body: "" };
        response.statusCode = answer.status;
        response.setHeader("cache-control", answer.cacheControl ?? "no-store");
        response.setHeader("x-vercel-id", `cle1::${answer.region ?? "fra1"}::abc-123`);
        response.end(answer.body);
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    cleanup.push(() => server.close());
    const child = spawn("node", [join(repo, "scripts/release/check-online.mjs")], {
      env: {
        PATH: process.env.PATH,
        APP_URL: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
        BUILD_ID: "build-1",
        REGISTRATION: "false",
        EXPECTED_REGION: "fra1",
        WAIT_SECONDS: "0",
        ...env,
      },
    });
    let text = "";
    child.stdout.on("data", (chunk: Buffer) => (text += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (text += chunk.toString()));
    const status = await new Promise<number | null>((resolve) => child.on("close", resolve));
    return { status, text, requests };
  }

  it("passes for the new version with a closed registration", async () => {
    const { status, requests } = await check(CLOSED);
    expect(status).toBe(0);
    // Never a complete registration: with an open one, it would create an account.
    expect(requests.find(({ path }) => path.endsWith("auth.register"))?.body).toBe("{}");
  });

  it("passes for an open registration only if it should be open", async () => {
    expect((await check(OPEN, { REGISTRATION: "true" })).status).toBe(0);
    expect((await check(OPEN)).status).toBe(1);
    expect((await check(CLOSED, { REGISTRATION: "true" })).status).toBe(1);
  });

  it.each([
    ["the old version is still online", { "/_next/static/build-1/_buildManifest.js": undefined }],
    ["the sign-in page fails", { "/sign-in": { status: 500, body: "" } }],
    ["the sign-in page leads to registration", { "/sign-in": OPEN["/sign-in"] }],
    ["the app cannot reach the database", { "/api/trpc/auth.session": { status: 500, body: "" } }],
    ["registration is not refused", { "/api/trpc/auth.register": { status: 200, body: "{}" } }],
    [
      "another region answers",
      { "/api/trpc/auth.session": { ...CLOSED["/api/trpc/auth.session"], region: "iad1" } },
    ],
    // The answers of the online app before feature 013.
    ...["/api/trpc/auth.session", "/api/trpc/auth.register"].map(
      (path): [string, Record<string, unknown>] => [
        `the answer of ${path} may be stored`,
        { [path]: { ...CLOSED[path], cacheControl: "public, max-age=0, must-revalidate" } },
      ],
    ),
  ])("fails when %s", async (_, change) => {
    const answers = { ...CLOSED, ...change } as Record<string, Answer>;
    expect((await check(answers)).status).toBe(1);
  });
});

describe("release.yml", () => {
  const text = readFileSync(join(repo, ".github/workflows/release.yml"), "utf8");
  const code = text.replace(/^\s*#.*$/gm, "");

  it("starts only by hand, one at a time, with the protected environment", () => {
    expect(/^on:\n((?: .*)?\n)+/m.exec(code)?.[0].trim()).toBe("on:\n  workflow_dispatch:");
    expect(code).toMatch(/^concurrency:\n {2}group: release\n {2}cancel-in-progress: false$/m);
    expect(code).toMatch(/^ {4}environment: production$/m);
  });

  it("gives keys only to steps, and none before the guard", () => {
    const steps = code.slice(code.indexOf("    steps:"));
    expect(code.slice(0, code.indexOf("    steps:"))).not.toContain("secrets.");
    expect(steps.slice(0, steps.indexOf("release-guard.mjs"))).not.toContain("secrets.");
  });

  it("keeps the order: guard, build, database, upload, test", () => {
    const order = [
      "scripts/release-guard.mjs",
      "pnpm verify:vercel-build",
      "pnpm db:migrate",
      "vercel deploy --prebuilt --prod",
      "scripts/release/check-online.mjs",
    ].map((part) => code.indexOf(part));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("builds with the value that the guard has checked", () => {
    expect(code.match(/REGISTRATION_OPEN:.*/g)).toEqual([
      "REGISTRATION_OPEN: ${{ vars.REGISTRATION_OPEN }}",
      "REGISTRATION_OPEN: ${{ steps.guard.outputs.registration }}",
    ]);
  });

  it("never prints the environment and never goes on after an error", () => {
    expect(code).not.toMatch(/\bprintenv\b|\benv$|set -x|continue-on-error/m);
  });
});
