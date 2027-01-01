/**
 * Whether new accounts can be created (feature 012, FR-006). Closed unless
 * REGISTRATION_OPEN is exactly `true`, so that a missing or misspelled value
 * never opens it.
 *
 * In the built app this is no longer a variable: `next.config.ts` writes the
 * value into the build, and changing it on the server has no effect. Only the
 * notation `process.env.REGISTRATION_OPEN` is replaced there, so it must stay
 * exactly like this, and nothing else may read the variable.
 */
export function isRegistrationOpen(): boolean {
  return process.env.REGISTRATION_OPEN === "true";
}
