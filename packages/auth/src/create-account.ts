import { randomUUID } from "node:crypto";
import { isUniqueViolation, sql, withWorkspace, type Database } from "@finance/db";
import { recordAuditEvent } from "./audit.js";

export interface NewAccount {
  /** Already lower-case. */
  readonly email: string;
  readonly displayName: string;
  /** From `hashPassword`, never the password. */
  readonly passwordHash: string;
  /**
   * The token that the confirmation link will carry, or `null` for an account
   * that is confirmed at once. Only the owner's command passes `null` (feature
   * 012, FR-013): it needs the key of the database, which proves more than an
   * e-mail address does.
   */
  readonly confirmToken: { readonly hash: string; readonly expiresAt: Date } | null;
}

export interface CreatedAccount {
  /** False if the address already has an account. Then nothing was written. */
  readonly created: boolean;
  readonly userId: string;
  readonly workspaceId: string;
}

/** Creates a workspace with one account in it. Used by `auth.register` and `account:create`. */
export async function createAccount(db: Database, account: NewAccount): Promise<CreatedAccount> {
  const { email, displayName, passwordHash, confirmToken } = account;

  // Generated here, before either row exists, so the transaction can be
  // opened with the workspace it is about to create — no unscoped read
  // of `users` is needed to detect a collision (ADR 0008): the unique
  // index on lower(email) raises 23505 regardless of row visibility.
  const workspaceId = randomUUID();
  const userId = randomUUID();
  const confirmedAt = confirmToken === null ? new Date() : null;

  try {
    // One transaction: the account, its workspace and its first token
    // exist together or not at all (FR-001, FR-002). A duplicate fails at
    // the user insert, so nothing after it is reached.
    await withWorkspace(db, workspaceId, async (tx) => {
      await tx.execute(
        sql`insert into "workspaces" ("id", "name") values (${workspaceId}, ${displayName})`,
      );
      await tx.execute(
        sql`insert into "users" ("id", "workspace_id", "email", "display_name", "password_hash", "confirmed", "confirmed_at")
            values (${userId}, ${workspaceId}, ${email}, ${displayName}, ${passwordHash}, ${confirmedAt !== null}, ${confirmedAt})`,
      );
      if (confirmToken === null) {
        await recordAuditEvent(tx, { type: "account_confirmed", workspaceId, userId });
      } else {
        await tx.execute(
          sql`insert into "confirmation_tokens" ("workspace_id", "user_id", "token_hash", "expires_at")
              values (${workspaceId}, ${userId}, ${confirmToken.hash}, ${confirmToken.expiresAt})`,
        );
      }
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return { created: false, userId, workspaceId };
  }

  return { created: true, userId, workspaceId };
}

/**
 * Sets a new password and ends all sessions of the account, together or not at
 * all. Returns `null` if the address has no account. An unconfirmed account
 * stays unconfirmed: a new password does not prove the address.
 */
export async function setPassword(
  db: Database,
  account: { readonly email: string; readonly passwordHash: string },
): Promise<{ readonly confirmed: boolean } | null> {
  // The same lookup as in `auth.signIn`, because a workspace cannot be scoped
  // before the account is found (ADR 0008).
  const found = await db.execute<{ user_id: string; workspace_id: string; confirmed: boolean }>(
    sql`select "user_id", "workspace_id", "confirmed" from app_authenticate(${account.email})`,
  );
  const row = found.rows[0];
  if (!row) return null;

  await withWorkspace(db, row.workspace_id, async (tx) => {
    await tx.execute(
      sql`update "users" set "password_hash" = ${account.passwordHash}, "updated_at" = now()
          where "id" = ${row.user_id}`,
    );
    await tx.execute(sql`delete from "sessions" where "user_id" = ${row.user_id}`);
  });
  return { confirmed: row.confirmed };
}
