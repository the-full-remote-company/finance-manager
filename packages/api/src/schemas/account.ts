import { z } from "zod";

/**
 * The rules for a new account, shared by `auth.register` and the account
 * commands (feature 012, FR-013), so that the two cannot drift apart.
 */

/** Case-insensitive per `users_email_lower_key`; normalised once, at the boundary. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const newPasswordSchema = z.string().min(12);
export const displayNameSchema = z.string().min(1).max(120);
