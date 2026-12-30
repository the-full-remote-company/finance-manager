/**
 * Trial of feature 012, removed in phase 2.
 *
 * Prints an address of the database `trial`, which the trial creates next to
 * the final one and deletes at the end. No step of the trial gets the address
 * of the final database under a name that a test or a migration reads.
 *
 *   node scripts/trial/address.mjs owner  the owner role, direct
 *   node scripts/trial/address.mjs app    the role `app`, through Neon's pool
 *   node scripts/trial/address.mjs mask   tells GitHub to hide every part of
 *                                         the addresses in the log, because it
 *                                         hides a secret only as a whole
 *
 * Reads FINAL_DATABASE_URL and APP_DB_PASSWORD.
 */

const DATABASE = "trial";

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!process.env.FINAL_DATABASE_URL) stop("The secret DATABASE_URL_OWNER is missing.");
if (!process.env.APP_DB_PASSWORD) stop("The secret APP_DB_PASSWORD is missing.");

let final;
try {
  final = new URL(process.env.FINAL_DATABASE_URL.trim());
} catch {
  // Without the error itself: it would contain the address.
  stop("DATABASE_URL_OWNER is not an address that starts with postgresql://");
}

const [endpoint, ...domain] = final.hostname.split(".");
if (!final.hostname.endsWith(".neon.tech")) stop("DATABASE_URL_OWNER is not an address at Neon.");
if (endpoint.endsWith("-pooler")) {
  stop('DATABASE_URL_OWNER is the pooled address. Copy it with "Connection pooling" off.');
}
if (!final.hostname.includes("eu-central-1")) stop("The database is not in Frankfurt.");
if (final.pathname === `/${DATABASE}`) {
  stop(`The final database is named "${DATABASE}". The trial would delete it.`);
}

const trial = new URL(final);
trial.pathname = `/${DATABASE}`;

const app = new URL(trial);
app.hostname = [`${endpoint}-pooler`, ...domain].join(".");
app.username = "app";
app.password = process.env.APP_DB_PASSWORD;

switch (process.argv[2]) {
  case "owner":
    console.log(trial.href);
    break;
  case "app":
    console.log(app.href);
    break;
  case "mask":
    for (const value of [
      final.href,
      final.password,
      decodeURIComponent(final.password),
      trial.href,
      app.href,
      final.hostname,
      app.hostname,
      endpoint,
    ]) {
      console.log(`::add-mask::${value}`);
    }
    console.log("The addresses are complete, in Frankfurt, and hidden in this log.");
    break;
  default:
    stop("Say which address: owner, app or mask.");
}
