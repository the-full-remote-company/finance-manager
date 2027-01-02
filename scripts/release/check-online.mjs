#!/usr/bin/env node
/**
 * Tests the online app from outside after a release (feature 012, step 6 of
 * the release action). It changes nothing there and needs no key.
 *
 *   APP_URL          address of the app
 *   BUILD_ID         the build that has to be online (apps/web/.next/BUILD_ID)
 *   REGISTRATION     `true` if registration should be open, otherwise closed
 *   EXPECTED_REGION  region of Vercel that has to answer, for example fra1
 *   WAIT_SECONDS     how long the new version may take to appear, default 60
 *
 * `--only-version` stops after the question whether the new version is online.
 */

import { setTimeout as sleep } from "node:timers/promises";

const { APP_URL, BUILD_ID, EXPECTED_REGION } = process.env;
const open = process.env.REGISTRATION === "true";
const waitSeconds = Number(process.env.WAIT_SECONDS ?? 60);

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, options = {}) {
  const response = await fetch(new URL(path, APP_URL), {
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
    ...options,
  });
  return { response, body: await response.text() };
}

/** Feature 013, FR-012: the hosting provider can add a value of its own. */
function expectNotStored({ response }, name) {
  const value = response.headers.get("cache-control") ?? "nothing";
  expect(value.includes("no-store"), `${name} may be stored by the browser (${value})`);
}

/** Only the files of the new build have its name in their address. */
async function newVersionIsOnline() {
  const end = Date.now() + waitSeconds * 1000;
  for (;;) {
    const { response } = await request(`/_next/static/${BUILD_ID}/_buildManifest.js`);
    if (response.status === 200) return true;
    if (Date.now() >= end) return false;
    await sleep(5_000);
  }
}

async function run() {
  expect(APP_URL && BUILD_ID, "APP_URL or BUILD_ID is missing");
  expect(await newVersionIsOnline(), "the new version is not online");
  console.log("The new version is online.");
  if (process.argv.includes("--only-version")) return;

  const signIn = await request("/sign-in");
  expect(signIn.response.status === 200, `/sign-in answered ${String(signIn.response.status)}`);
  expect(signIn.body.includes("<html"), "/sign-in is not a page");
  const hasLink = signIn.body.includes('href="/register"');
  expect(hasLink === open, `the sign-in page ${hasLink ? "has a" : "has no"} link to register`);
  console.log("The sign-in page opens.");

  // With a made-up session, so that the app has to ask the database.
  const session = await request("/api/trpc/auth.session?input=%7B%7D", {
    headers: { cookie: "__Host-session=release-check" },
  });
  expect(
    session.response.status === 200,
    `the app cannot use the database (${String(session.response.status)})`,
  );
  console.log("The app reaches the database.");
  expectNotStored(session, "a data answer");

  if (EXPECTED_REGION) {
    // <where the request arrived>::<where the function ran>::<number>
    const parts = (session.response.headers.get("x-vercel-id") ?? "").split("::");
    expect(parts.length >= 3, "the answer names no region");
    expect(parts[1] === EXPECTED_REGION, `the function ran in ${parts[1]}, not ${EXPECTED_REGION}`);
    console.log(`The server function runs in ${parts[1]}.`);
  }

  // Without any input. A closed registration refuses before it looks at the
  // input. An open one refuses the input, so this never creates an account.
  const register = await request("/api/trpc/auth.register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  const refused =
    register.response.status === 403 && register.body.includes('"REGISTRATION_CLOSED"');
  if (open) {
    expect(register.response.status === 400, "registration is not open, but it should be");
  } else {
    expect(refused, `REGISTRATION IS NOT CLOSED (${String(register.response.status)})`);
  }
  console.log(`Registration is ${open ? "open" : "closed"}.`);
  expectNotStored(register, "an error answer");
  console.log("Data answers may not be stored.");
}

try {
  await run();
} catch (error) {
  console.error(`The online app failed the test: ${error.cause?.code ?? error.message}`);
  process.exitCode = 1;
}
