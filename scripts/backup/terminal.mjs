import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

/**
 * Questions in the terminal. What is typed after `askHidden` does not appear,
 * and without a history the arrow keys cannot bring it back.
 */
export function openTerminal() {
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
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
  return {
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
    close: () => {
      terminal.close();
    },
  };
}

/** A reason to stop that is safe to show: it never contains anything that was typed. */
export class Refusal extends Error {}

/** Runs `work` and answers with the exit code. Says only what is safe to show. */
export async function answer(terminal, work) {
  try {
    await work();
    return 0;
  } catch (error) {
    terminal.say(
      error instanceof Refusal
        ? error.message
        : `Stopped by an error (${error?.code ?? "unknown"}).`,
    );
    return 1;
  }
}
