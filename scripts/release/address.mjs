#!/usr/bin/env node
/**
 * The addresses of the online database, for release.yml.
 *
 *   node scripts/release/address.mjs owner  the owner role, direct
 *   node scripts/release/address.mjs app    the role `app`, through Neon's pool
 *   node scripts/release/address.mjs mask   tells GitHub to hide every part of
 *                                           the addresses in the log, because it
 *                                           hides a secret only as a whole
 *
 * Reads DATABASE_URL_OWNER and APP_DB_PASSWORD. Both addresses demand an
 * encrypted connection with a checked certificate.
 */

function stop(message) {
  console.error(message);
  process.exit(1);
}

const { DATABASE_URL_OWNER, APP_DB_PASSWORD } = process.env;
if (!DATABASE_URL_OWNER) stop("The secret DATABASE_URL_OWNER is missing.");
if (!APP_DB_PASSWORD) stop("The secret APP_DB_PASSWORD is missing.");

const given = DATABASE_URL_OWNER.trim();
// Without the value itself in the message: it is a key.
if (!URL.canParse(given) || !/^postgres(ql)?:$/.test(new URL(given).protocol)) {
  stop("DATABASE_URL_OWNER is not an address that starts with postgresql://");
}

const owner = new URL(given);
const [endpoint, ...domain] = owner.hostname.split(".");
if (!owner.hostname.endsWith(".neon.tech")) stop("DATABASE_URL_OWNER is not an address at Neon.");
if (endpoint.endsWith("-pooler")) {
  stop('DATABASE_URL_OWNER is the pooled address. Copy it with "Connection pooling" off.');
}
if (!domain.includes("eu-central-1")) stop("The database is not in Frankfurt.");
owner.searchParams.set("sslmode", "verify-full");

const app = new URL(owner);
app.hostname = [`${endpoint}-pooler`, ...domain].join(".");
app.username = "app";
app.password = encodeURIComponent(APP_DB_PASSWORD);

switch (process.argv[2]) {
  case "owner":
    console.log(owner.href);
    break;
  case "app":
    console.log(app.href);
    break;
  case "mask":
    for (const value of new Set([
      given,
      owner.href,
      app.href,
      owner.password,
      decodeURIComponent(owner.password),
      app.password,
      APP_DB_PASSWORD,
      owner.hostname,
      app.hostname,
      endpoint,
    ])) {
      if (value) console.log(`::add-mask::${value}`);
    }
    console.log("The addresses are complete, in Frankfurt, and hidden in this log.");
    break;
  default:
    stop("Say which address: owner, app or mask.");
}
