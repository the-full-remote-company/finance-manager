#!/usr/bin/env node
/**
 * The checks in front of a release (feature 012, FR-014, FR-015, FR-020). Runs
 * as the first step of release.yml, before any key is used, and stops if
 *
 *  - the release was not started from `main`, or a newer `main` exists, which
 *    is also the case when somebody repeats an old run,
 *  - one of the 12 required checks of this version is not green,
 *  - registration should be open although the household exception is in force.
 *
 * Needs the variables that GitHub sets for every run, GITHUB_TOKEN to read the
 * checks, and REGISTRATION_OPEN. Writes `registration=true|false` for the build:
 * the value that was checked here is the one that is built.
 *
 * `--exception <file>` is for the tests.
 */

import { appendFileSync, readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const given = process.argv.indexOf("--exception");
const exceptionFile =
  given === -1 ? join(root, "decisions/household-exception.json") : process.argv[given + 1];

/** The same names as in the rulesets of `main` and `feature/**`. A test compares them with ci.yml. */
const REQUIRED = [
  "Type check",
  "Code check",
  "Style check",
  "Formatting",
  "Container image pins",
  "Unit tests and coverage floors",
  "Integration and cross-tenant isolation",
  "Design system contract",
  "OpenAPI document is generated, not hand-maintained",
  "End-to-end and accessibility",
  "Self-hosted build boots against the container database",
  "Dependency vulnerability scan",
];

/** ADR 0016 lists five. Fewer in the file means that one was lost, not settled. */
const POINTS = 5;

function summary(text) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
}

function stop(...lines) {
  const text = ["Nothing was changed online.", "", ...lines].join("\n");
  console.error(text);
  summary(`## The release was stopped\n\n${text}`);
  process.exit(1);
}

async function github(path) {
  const url = `${process.env.GITHUB_API_URL}/repos/${process.env.GITHUB_REPOSITORY}/${path}`;
  const response = await fetch(url, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    },
  });
  if (!response.ok) stop(`GitHub answered ${String(response.status)} for ${path}.`);
  return response.json();
}

async function checkRuns(sha) {
  const runs = [];
  for (let page = 1; ; page += 1) {
    const part = await github(
      `commits/${sha}/check-runs?filter=latest&per_page=100&page=${String(page)}`,
    );
    runs.push(...part.check_runs);
    if (part.check_runs.length === 0 || runs.length >= part.total_count) return runs;
  }
}

/** What is wrong with one required check, or null. */
function problemOf(name, runs) {
  // Only GitHub Actions: another app could report a check with the same name.
  const own = runs.filter((run) => run.name === name && run.app?.slug === "github-actions");
  if (own.length === 0) return "did not run";
  if (own.some((run) => run.status !== "completed")) return "is not finished";
  const bad = own.find((run) => run.conclusion !== "success");
  return bad ? `ended with "${bad.conclusion}"` : null;
}

/** A missing or unreadable file counts as an exception in force. */
function readException() {
  try {
    const content = JSON.parse(readFileSync(exceptionFile, "utf8"));
    return {
      inForce: content.inForce !== false,
      points: Array.isArray(content.beforeOpening) ? content.beforeOpening : [],
    };
  } catch {
    return { inForce: true, points: [] };
  }
}

/** The record has to be a file of this repository. */
function isRecorded(record) {
  if (typeof record !== "string" || record === "") return false;
  const path = resolve(root, record);
  const inside = relative(root, path);
  if (inside.startsWith("..") || isAbsolute(inside)) return false;
  return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
}

function checkOpening() {
  const { inForce, points } = readException();
  const open = points.filter((point) => point?.settled !== true || !isRecorded(point.record));
  if (!inForce && open.length === 0 && points.length >= POINTS) return;

  stop(
    inForce
      ? "Registration should be open (REGISTRATION_OPEN), but the app may run at Vercel and Neon"
      : "Registration should be open (REGISTRATION_OPEN). The exception has ended, but not all",
    inForce
      ? "only for the owner's household. That exception is still in force."
      : "points are settled and recorded.",
    "",
    "Before the app is opened for others, this has to be settled and recorded:",
    "",
    ...(open.length > 0
      ? open.map((point) => `  - ${String(point?.point)}`)
      : ["  - the points listed in decision record 0016"]),
    "",
    'How: decisions/0016-household-exception.md, section "How it is enforced".',
    "To release with a closed registration, remove REGISTRATION_OPEN from the environment",
    "`production` or set it to false.",
  );
}

const { GITHUB_REF, GITHUB_SHA } = process.env;

if (GITHUB_REF !== "refs/heads/main") {
  stop(`A release starts only from main, not from ${String(GITHUB_REF)}.`);
}

const latest = (await github("commits/main")).sha;
if (latest !== GITHUB_SHA) {
  stop(
    `This run belongs to ${String(GITHUB_SHA)}, which is not the latest version of main.`,
    'Start a new release with "Run workflow", do not repeat an old one.',
  );
}

const runs = await checkRuns(GITHUB_SHA);
const problems = REQUIRED.flatMap((name) => {
  const problem = problemOf(name, runs);
  return problem ? [`  - ${name}: ${problem}`] : [];
});
if (problems.length > 0) {
  stop(
    "Not all required checks of the latest main are green:",
    "",
    ...problems,
    "",
    "Wait until they are finished, or correct the error in main first.",
  );
}

// Everything except exactly `true` is a closed registration (FR-006).
const registration = process.env.REGISTRATION_OPEN === "true";
if (registration) checkOpening();

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `registration=${String(registration)}\n`);
}
console.log(`Version ${GITHUB_SHA}: latest main, all ${String(REQUIRED.length)} checks green.`);
console.log(`Registration: ${registration ? "open" : "closed"}.`);
