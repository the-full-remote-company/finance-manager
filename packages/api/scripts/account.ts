import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { createAccountCommand, setPasswordCommand } from "./account-commands.js";

/** The terminal for `account:create` and `account:set-password`. */

const COMMANDS = { create: createAccountCommand, "set-password": setPasswordCommand };
const command = COMMANDS[process.argv[2] as keyof typeof COMMANDS] as
  typeof createAccountCommand | undefined;

// Nothing is accepted as an argument or through a pipe: both would end up in
// the history of the terminal.
if (!command || process.argv.length > 3 || !process.stdin.isTTY) {
  console.error("Run `pnpm account:create` or `pnpm account:set-password` in a terminal,");
  console.error("without anything after it. The command asks for everything it needs.");
  process.exit(1);
}

let hidden = false;
const output = new Writable({
  write(chunk: Buffer, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
// Without a history, the arrow keys cannot bring a password back to the screen.
const terminal = createInterface({
  input: process.stdin,
  output,
  terminal: true,
  historySize: 0,
});
terminal.on("SIGINT", () => {
  process.stdout.write("\nStopped.\n");
  process.exit(130);
});

process.exitCode = await command({
  ask: (question) => terminal.question(question),
  askHidden: async (question) => {
    process.stdout.write(question);
    hidden = true;
    try {
      return await terminal.question("");
    } finally {
      hidden = false;
      process.stdout.write("\n");
    }
  },
  say: (line) => {
    console.log(line);
  },
});
terminal.close();
