import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { answer, Refusal } from "./terminal.mjs";

/**
 * `pnpm backup:install` and `pnpm backup:uninstall` (feature 012, T036).
 *
 * The daily copy is installed outside of the repository. So it also runs while
 * another branch is checked out, and macOS lets a program in the background read
 * that folder, unlike "Documents" or the desktop.
 *
 * The address of the database is stored only in the keychain. The private key
 * for opening the copies is never stored here.
 */

const LABEL = "com.thefullremotecompany.finance-manager.backup";
const KEYCHAIN = ["-s", "finance-manager-backup", "-a", "database"];

export const placesIn = (home) => {
  const folder = join(home, "Library/Application Support/finance-manager");
  return {
    folder,
    copies: join(folder, "copies"),
    script: join(folder, "backup.sh"),
    recipient: join(folder, "recipient.txt"),
    agent: join(home, `Library/LaunchAgents/${LABEL}.plist`),
  };
};

function run(command, args, input = "") {
  const { status, stdout, error } = spawnSync(command, args, { encoding: "utf8", input });
  return { ok: status === 0 && !error, out: stdout ?? "" };
}

/** The address as the copy uses it, always with a checked certificate online. */
function parseAddress(input) {
  const url = URL.canParse(input) ? new URL(input) : null;
  if (!url || !/^postgres(ql)?:$/.test(url.protocol) || !url.hostname) {
    throw new Refusal("This is not the address of a database. It begins with postgresql://");
  }
  // It is passed on in a line of text, between quotation marks.
  if (!/^[\x21-\x7e]+$/.test(input) || /["'\\`$]/.test(input)) {
    throw new Refusal("The address contains a character that does not belong there.");
  }
  if (url.username === "app") {
    throw new Refusal("The role `app` cannot read everything. Use the address of the owner role.");
  }
  if (url.hostname.split(".")[0].endsWith("-pooler")) {
    throw new Refusal('This is the pooled address. Copy it with "Connection pooling" off.');
  }
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.href;
}

const escapeXml = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/**
 * Every hour, 17 minutes past, and after the login. If the Mac was asleep at
 * that time, macOS starts it after waking. The script itself decides whether a
 * copy is due.
 */
export const plist = (script) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>${escapeXml(script)}</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Minute</key>
    <integer>17</integer>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>ProcessType</key>
  <string>Background</string>
</dict>
</plist>
`;

function checkTools({ platform }) {
  if (platform !== "darwin") throw new Refusal("The daily copy is made for macOS.");
  if (!run("age", ["--version"]).ok) {
    throw new Refusal("The program `age` is missing. Install it with: brew install age");
  }
  if (!run("docker", ["info"]).ok) throw new Refusal("Start Docker first.");
}

export function install(terminal, { home, platform, uid }) {
  return answer(terminal, async () => {
    checkTools({ platform });
    const places = placesIn(home);

    const address = parseAddress(
      (await terminal.askHidden("Address of the database, owner role (hidden): ")).trim(),
    );
    const publicKey = (await terminal.ask("Public key for the copies (age1...): ")).trim();
    if (publicKey.startsWith("AGE-SECRET-KEY")) {
      throw new Refusal("This is the private key. It belongs only in your password manager.");
    }
    if (!/^age1[a-z0-9]+$/.test(publicKey) || !run("age", ["-r", publicKey], "test").ok) {
      throw new Refusal("This is not a public key of `age`. It begins with age1");
    }

    mkdirSync(places.copies, { recursive: true, mode: 0o700 });
    chmodSync(places.folder, 0o700);
    copyFileSync(join(dirname(fileURLToPath(import.meta.url)), "backup.sh"), places.script);
    writeFileSync(places.recipient, `${publicKey}\n`);

    // Through the input, because arguments appear in the list of processes.
    run("security", ["-i"], `add-generic-password -U ${KEYCHAIN.join(" ")} -w "${address}"\n`);
    if (run("security", ["find-generic-password", ...KEYCHAIN, "-w"]).out.trim() !== address) {
      throw new Refusal("The address could not be stored in the keychain.");
    }

    terminal.say("Making the first copy ...");
    const first = spawnSync("/bin/bash", [places.script, "--now"], {
      stdio: ["ignore", "inherit", "inherit"],
      env: { ...process.env, HOME: home },
    });
    if (first.status !== 0) {
      throw new Refusal("The daily copy is not set up. Correct the error and start again.");
    }

    // Time Machine would keep the copies longer than 30 days (FR-011).
    if (!run("tmutil", ["addexclusion", places.folder]).ok) {
      terminal.say("Exclude this folder from Time Machine yourself, see docs/operations.md:");
      terminal.say(`  ${places.folder}`);
    }

    mkdirSync(dirname(places.agent), { recursive: true });
    writeFileSync(places.agent, plist(places.script));
    const domain = `gui/${String(uid)}`;
    run("launchctl", ["bootout", `${domain}/${LABEL}`]);
    // macOS may need a moment to remove the old one.
    const started = () => run("launchctl", ["bootstrap", domain, places.agent]).ok;
    if (!started()) {
      spawnSync("sleep", ["2"]);
      if (!started()) throw new Refusal("macOS did not accept the daily start.");
    }

    run("osascript", [
      "-e",
      'display notification "This is how you hear about a missing copy." with title "Finance Manager"',
    ]);
    terminal.say("");
    terminal.say("The daily copy is set up. The copies are in:");
    terminal.say(`  ${places.copies}`);
    terminal.say("macOS has just shown a notice. If you did not see it, allow notices from");
    terminal.say('"Script Editor" in the system settings. Otherwise you will not hear about');
    terminal.say("missing copies.");
  });
}

export function uninstall(terminal, { home, platform, uid }) {
  return answer(terminal, () => {
    if (platform !== "darwin") throw new Refusal("The daily copy is made for macOS.");
    const places = placesIn(home);
    run("launchctl", ["bootout", `gui/${String(uid)}/${LABEL}`]);
    run("security", ["delete-generic-password", ...KEYCHAIN]);
    for (const file of [
      places.agent,
      places.script,
      places.recipient,
      join(places.folder, "last-attempt.log"),
      join(places.folder, "last-notice"),
    ]) {
      rmSync(file, { force: true });
    }
    terminal.say("The daily copy is removed, and the address is deleted from the keychain.");
    terminal.say("The copies are still there. Nothing deletes them after 30 days any more, so");
    terminal.say("delete them yourself:");
    terminal.say(`  ${places.copies}`);
  });
}
