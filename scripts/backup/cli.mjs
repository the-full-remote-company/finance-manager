#!/usr/bin/env node
/** The terminal for `pnpm backup:install`, `backup:now`, `backup:restore` and `backup:uninstall`. */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { install, placesIn, uninstall } from "./install.mjs";
import { restore } from "./restore.mjs";
import { openTerminal } from "./terminal.mjs";

const options = { home: homedir(), platform: process.platform, uid: process.getuid?.() };
const places = placesIn(options.home);

function now() {
  if (!existsSync(places.script)) {
    console.error("The daily copy is not set up. Run: pnpm backup:install");
    return 1;
  }
  return spawnSync("/bin/bash", [places.script, "--now"], { stdio: "inherit" }).status ?? 1;
}

const commands = {
  install: (terminal) => install(terminal, options),
  restore: (terminal) => restore(terminal, { copies: places.copies }),
  uninstall: (terminal) => uninstall(terminal, options),
};
const command = commands[process.argv[2]];

if (process.argv[2] === "now" && process.argv.length === 3) {
  process.exitCode = now();
} else if (!command || process.argv.length > 3 || !process.stdin.isTTY) {
  // A key given as an argument would end up in the history of the terminal.
  console.error("Run `pnpm backup:install`, `backup:now`, `backup:restore` or `backup:uninstall`");
  console.error("in a terminal, without anything after it. It asks for everything it needs.");
  process.exitCode = 1;
} else {
  const terminal = openTerminal();
  process.exitCode = await command(terminal);
  terminal.close();
}
