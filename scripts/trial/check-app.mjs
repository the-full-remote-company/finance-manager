/**
 * Trial of feature 012, removed in phase 2. Uses the app from outside,
 * with a made-up account, and writes the results into the summary of the run.
 *
 *   APP_URL             address of the app
 *   DATABASE_URL_OWNER  database of the trial, confirms the account, because no e-mail is sent
 *   EXPECTED_REGION     region that has to answer, for example fra1
 *   BREAK_MINUTES       how long nobody uses the app before the last part
 */

import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(new URL("../../packages/db/package.json", import.meta.url));
const pg = require("pg");

const base = process.env.APP_URL;
const region = process.env.EXPECTED_REGION;
const breakMinutes = Number(process.env.BREAK_MINUTES ?? 11);
const LIMIT_MS = 10_000; // SC-003

const email = `trial-${randomUUID()}@example.test`;
const password = randomUUID();
const results = [];

function record(what, result) {
  results.push({ what, result });
  console.log(`${what}: ${result}`);
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

/** One request, never repeated: a retry would hide an error after the break. */
async function request(path, options = {}) {
  const start = performance.now();
  const response = await fetch(new URL(path, base), { redirect: "manual", ...options });
  const body = await response.text();
  return { response, body, ms: Math.round(performance.now() - start) };
}

async function call(procedure, { input, cookie, query = "" } = {}) {
  const { response, body, ms } = await request(`/api/trpc/${procedure}${input ? "" : query}`, {
    method: input ? "POST" : "GET",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(input ? { body: JSON.stringify(input) } : {}),
  });
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    parsed = {};
  }
  const code = parsed.error?.data?.appCode ?? parsed.error?.data?.code ?? "no code";
  expect(response.ok, `${procedure} answered ${String(response.status)} (${code})`);
  return { response, data: parsed.result?.data, ms };
}

async function owner(query, values = []) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER });
  await client.connect();
  try {
    return await client.query(query, values);
  } finally {
    await client.end();
  }
}

const startedAt = "select pg_postmaster_start_time()::text as at";

async function page(path) {
  const { response, body, ms } = await request(path);
  expect(response.status === 200, `${path} answered ${String(response.status)}`);
  expect(body.includes("<html"), `${path} is not a page`);
  return ms;
}

async function signIn() {
  const { response, ms } = await call("auth.signIn", { input: { email, password } });
  const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
  expect(cookie, "signing in set no cookie");
  return { cookie, ms };
}

async function run() {
  for (const path of ["/sign-in", "/register"]) {
    record(`Page ${path}`, `opens, ${String(await page(path))} ms`);
  }

  const health = await call("health.ping");
  if (region) {
    // <where the request arrived>::<where the function ran>::<number>
    const id = health.response.headers.get("x-vercel-id") ?? "";
    const parts = id.split("::");
    expect(parts.length >= 3, `the answer names no region of a function: "${id}"`);
    record("Request arrived in", parts[0]);
    record("Server function ran in", parts[1]);
    expect(parts[1] === region, `the function ran in ${parts[1]}, not in ${region}`);
  }

  const created = await call("auth.register", {
    input: { email, password, displayName: "Trial" },
  });
  record("Create an account", `works, ${String(created.ms)} ms`);

  const confirmed = await owner(
    'update "users" set "confirmed" = true, "confirmed_at" = now() where "email" = $1',
    [email],
  );
  expect(confirmed.rowCount === 1, "the account is not in the database");

  const first = await signIn();
  const session = await call("auth.session", { cookie: first.cookie, query: "?input=%7B%7D" });
  expect(session.data?.displayName === "Trial", "the session does not belong to the account");
  record("Sign in", `works, ${String(first.ms)} ms`);

  const before = (await owner(startedAt)).rows[0].at;
  console.log(`Now nobody uses the app for ${String(breakMinutes)} minutes.`);
  await sleep(breakMinutes * 60_000);

  const pageMs = await page("/sign-in");
  record(`First page after ${String(breakMinutes)} minutes`, `${String(pageMs)} ms`);
  const again = await signIn();
  record("First sign-in after it, at the first try", `works, ${String(again.ms)} ms`);

  // Only information: it proves that the database really slept in between.
  const after = (await owner(startedAt)).rows[0].at;
  record("Database slept during the break", before === after ? "no" : "yes");

  expect(pageMs <= LIMIT_MS, "the first page took longer than 10 seconds");
  expect(again.ms <= LIMIT_MS, "the first sign-in took longer than 10 seconds");
}

try {
  await run();
  record("Result", "passed");
} catch (error) {
  // An error of the database driver can carry the address, so only its code.
  record("Result", `failed: ${error.code ?? error.message}`);
  process.exitCode = 1;
} finally {
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map(({ what, result }) => `| ${what} | ${result} |`);
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      ["## App at Vercel", "", "| Check | Result |", "|---|---|", ...rows, ""].join("\n"),
    );
  }
}
