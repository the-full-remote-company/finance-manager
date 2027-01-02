import { hashIp, recordAuditEvent, verifyPassword } from "@finance/auth";
import { formatMonth } from "@finance/core";
import { eq, schema, sql } from "@finance/db";
import { z } from "zod";
import { appError, toTrpcError } from "../errors.js";
import { AUTH_RATE_LIMIT, consumeRateLimit, deleteRateLimits } from "../middleware/rate-limit.js";
import { moneyOut } from "../schemas/primitives.js";
import { protectedProcedure, router } from "../trpc.js";

/**
 * `dataRights`, per contracts/procedures.md. FR-040, FR-041, FR-035e.
 *
 * `export` is a query (HTTP GET) rather than a mutation so it is cacheable by
 * HTTP infrastructure but is explicitly excluded from the service-worker cache
 * by path, since a cached copy of the entire workspace is precisely the
 * personal data ADR 0006's purge exists to remove.
 *
 * `deleteAccount` requires re-authentication (password, not just session) and
 * the literal string "DELETE" as confirmation. Deletes the workspace row in
 * one transaction, cascading to every tenant-scoped table. Appends
 * `account_deleted` with null workspace_id and user_id so the retained audit
 * record carries no personal data (Article VIII, FR-006).
 */

const moneyOutSchema = z.object({ minor: z.string(), currency: z.string() });

function toISO(d: Date | string | null): string | null {
  if (d === null) return null;
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

function toISONN(d: Date | string): string {
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

export const dataRightsRouter = router({
  export: protectedProcedure
    .meta({
      openapi: { method: "GET", path: "/data-rights/export", tags: ["dataRights"] },
    })
    .input(z.void())
    .output(
      z.object({
        exportedAt: z.string(),
        schemaVersion: z.literal(1),
        workspace: z.object({ id: z.string(), name: z.string(), createdAt: z.string() }),
        users: z.array(
          z.object({
            id: z.string(),
            workspaceId: z.string(),
            email: z.string(),
            displayName: z.string(),
            confirmed: z.boolean(),
            confirmedAt: z.string().nullable(),
            createdAt: z.string(),
          }),
        ),
        accounts: z.array(
          z.object({
            id: z.string(),
            workspaceId: z.string(),
            name: z.string(),
            note: z.string().nullable(),
            sortOrder: z.number().int(),
            createdAt: z.string(),
          }),
        ),
        categories: z.array(
          z.object({
            id: z.string(),
            workspaceId: z.string(),
            name: z.string(),
            direction: z.enum(["income", "expense"]),
            sortOrder: z.number().int(),
            createdAt: z.string(),
          }),
        ),
        commitments: z.array(
          z.object({
            id: z.string(),
            workspaceId: z.string(),
            name: z.string(),
            direction: z.enum(["income", "expense"]),
            kind: z.enum(["expense", "reserve"]),
            categoryId: z.string(),
            sourceAccountId: z.string(),
            transferAccountId: z.string().nullable(),
            sharePercent: z.number().int(),
            rhythm: z.enum(["monthly", "quarterly", "half_yearly", "yearly", "one_off"]),
            anchorMonth: z.string().nullable(),
            startDate: z.string(),
            endDate: z.string().nullable(),
            noticeDeadline: z.string().nullable(),
            description: z.string().nullable(),
            createdAt: z.string(),
          }),
        ),
        commitmentAmounts: z.array(
          z.object({
            id: z.string(),
            workspaceId: z.string(),
            commitmentId: z.string(),
            effectiveFrom: z.string(),
            amount: moneyOutSchema,
            createdAt: z.string(),
          }),
        ),
        amountOverrides: z.array(
          z.object({
            id: z.string(),
            workspaceId: z.string(),
            commitmentId: z.string(),
            month: z.string(),
            amount: moneyOutSchema,
            createdAt: z.string(),
          }),
        ),
        auditEvents: z.array(
          z.object({
            id: z.string(),
            workspaceId: z.string().nullable(),
            userId: z.string().nullable(),
            type: z.string(),
            occurredAt: z.string(),
          }),
        ),
      }),
    )
    .query(async ({ ctx }) => {
      const workspaceId = ctx.session.workspaceId;

      const [workspace] = await ctx.db
        .select({
          id: schema.workspaces.id,
          name: schema.workspaces.name,
          createdAt: schema.workspaces.createdAt,
        })
        .from(schema.workspaces)
        .where(eq(schema.workspaces.id, workspaceId));
      if (!workspace) throw new Error("workspace not found");

      const users = await ctx.db
        .select({
          id: schema.users.id,
          workspaceId: schema.users.workspaceId,
          email: schema.users.email,
          displayName: schema.users.displayName,
          confirmed: schema.users.confirmed,
          confirmedAt: schema.users.confirmedAt,
          createdAt: schema.users.createdAt,
          // passwordHash deliberately excluded: it is a credential, not user data
          // (FR-040, SC-008). Sessions excluded for the same reason.
        })
        .from(schema.users)
        .where(eq(schema.users.workspaceId, workspaceId));

      const accounts = await ctx.db
        .select({
          id: schema.accounts.id,
          workspaceId: schema.accounts.workspaceId,
          name: schema.accounts.name,
          note: schema.accounts.note,
          sortOrder: schema.accounts.sortOrder,
          createdAt: schema.accounts.createdAt,
        })
        .from(schema.accounts)
        .where(eq(schema.accounts.workspaceId, workspaceId));

      const categories = await ctx.db
        .select({
          id: schema.categories.id,
          workspaceId: schema.categories.workspaceId,
          name: schema.categories.name,
          direction: schema.categories.direction,
          sortOrder: schema.categories.sortOrder,
          createdAt: schema.categories.createdAt,
        })
        .from(schema.categories)
        .where(eq(schema.categories.workspaceId, workspaceId));

      const commitments = await ctx.db
        .select({
          id: schema.commitments.id,
          workspaceId: schema.commitments.workspaceId,
          name: schema.commitments.name,
          direction: schema.commitments.direction,
          kind: schema.commitments.kind,
          categoryId: schema.commitments.categoryId,
          sourceAccountId: schema.commitments.sourceAccountId,
          transferAccountId: schema.commitments.transferAccountId,
          sharePercent: schema.commitments.sharePercent,
          rhythm: schema.commitments.rhythm,
          anchorMonth: schema.commitments.anchorMonth,
          startDate: schema.commitments.startDate,
          endDate: schema.commitments.endDate,
          noticeDeadline: schema.commitments.noticeDeadline,
          description: schema.commitments.description,
          createdAt: schema.commitments.createdAt,
        })
        .from(schema.commitments)
        .where(eq(schema.commitments.workspaceId, workspaceId));

      const commitmentAmounts = await ctx.db
        .select({
          id: schema.commitmentAmounts.id,
          workspaceId: schema.commitmentAmounts.workspaceId,
          commitmentId: schema.commitmentAmounts.commitmentId,
          effectiveFrom: schema.commitmentAmounts.effectiveFrom,
          amountMinor: schema.commitmentAmounts.amountMinor,
          currency: schema.commitmentAmounts.currency,
          createdAt: schema.commitmentAmounts.createdAt,
        })
        .from(schema.commitmentAmounts)
        .where(eq(schema.commitmentAmounts.workspaceId, workspaceId));

      const amountOverrides = await ctx.db
        .select({
          id: schema.amountOverrides.id,
          workspaceId: schema.amountOverrides.workspaceId,
          commitmentId: schema.amountOverrides.commitmentId,
          month: schema.amountOverrides.month,
          amountMinor: schema.amountOverrides.amountMinor,
          currency: schema.amountOverrides.currency,
          createdAt: schema.amountOverrides.createdAt,
        })
        .from(schema.amountOverrides)
        .where(eq(schema.amountOverrides.workspaceId, workspaceId));

      const auditEventsRows = await ctx.db
        .select({
          id: schema.auditEvents.id,
          workspaceId: schema.auditEvents.workspaceId,
          userId: schema.auditEvents.userId,
          type: schema.auditEvents.type,
          occurredAt: schema.auditEvents.occurredAt,
        })
        .from(schema.auditEvents)
        .where(eq(schema.auditEvents.workspaceId, workspaceId));

      // Append export_performed to audit log (FR-006).
      await recordAuditEvent(ctx.db, {
        type: "export_performed",
        workspaceId,
        userId: ctx.session.userId,
        ip: ctx.ip,
      });

      return {
        exportedAt: new Date().toISOString(),
        schemaVersion: 1 as const,
        workspace: {
          id: workspace.id,
          name: workspace.name,
          createdAt: toISONN(workspace.createdAt),
        },
        users: users.map((u) => ({
          id: u.id,
          workspaceId: u.workspaceId,
          email: u.email,
          displayName: u.displayName,
          confirmed: u.confirmed,
          confirmedAt: toISO(u.confirmedAt),
          createdAt: toISONN(u.createdAt),
        })),
        accounts: accounts.map((a) => ({
          id: a.id,
          workspaceId: a.workspaceId,
          name: a.name,
          note: a.note,
          sortOrder: a.sortOrder,
          createdAt: toISONN(a.createdAt),
        })),
        categories: categories.map((c) => ({
          id: c.id,
          workspaceId: c.workspaceId,
          name: c.name,
          direction: c.direction,
          sortOrder: c.sortOrder,
          createdAt: toISONN(c.createdAt),
        })),
        commitments: commitments.map((c) => ({
          id: c.id,
          workspaceId: c.workspaceId,
          name: c.name,
          direction: c.direction,
          kind: c.kind,
          categoryId: c.categoryId,
          sourceAccountId: c.sourceAccountId,
          transferAccountId: c.transferAccountId,
          sharePercent: c.sharePercent,
          rhythm: c.rhythm,
          anchorMonth: c.anchorMonth !== null ? formatMonth(c.anchorMonth) : null,
          startDate: c.startDate,
          endDate: c.endDate,
          noticeDeadline: c.noticeDeadline,
          description: c.description,
          createdAt: toISONN(c.createdAt),
        })),
        commitmentAmounts: commitmentAmounts.map((a) => ({
          id: a.id,
          workspaceId: a.workspaceId,
          commitmentId: a.commitmentId,
          effectiveFrom: a.effectiveFrom,
          amount: moneyOut({ minor: a.amountMinor, currency: a.currency }),
          createdAt: toISONN(a.createdAt),
        })),
        amountOverrides: amountOverrides.map((o) => ({
          id: o.id,
          workspaceId: o.workspaceId,
          commitmentId: o.commitmentId,
          month: formatMonth(o.month),
          amount: moneyOut({ minor: o.amountMinor, currency: o.currency }),
          createdAt: toISONN(o.createdAt),
        })),
        auditEvents: auditEventsRows.map((e) => ({
          id: e.id,
          workspaceId: e.workspaceId,
          userId: e.userId,
          type: e.type,
          occurredAt: toISONN(e.occurredAt),
        })),
      };
    }),

  deleteAccount: protectedProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/data-rights/delete-account",
        tags: ["dataRights"],
      },
    })
    .input(
      z.object({
        password: z.string().min(1),
        confirmation: z.literal("DELETE"),
      }),
    )
    .output(z.object({ ok: z.literal(true) }))
    .mutation(async ({ ctx, input }) => {
      // Rate-limit re-authentication attempts (same policy as sign-in).
      await consumeRateLimit(
        ctx.db,
        { identifier: ctx.session.userId, ip: ctx.ip },
        AUTH_RATE_LIMIT,
      );

      // Re-authentication: verify the password before destroying all data.
      const [user] = await ctx.db
        .select({ passwordHash: schema.users.passwordHash, email: schema.users.email })
        .from(schema.users)
        .where(eq(schema.users.id, ctx.session.userId));

      const valid = await verifyPassword(user?.passwordHash ?? "", input.password);
      if (!user || !valid) {
        throw toTrpcError(appError("AUTH_FAILED"));
      }

      // Delete the workspace in one transaction (the protectedProcedure's
      // withWorkspace transaction). Cascades to every tenant-scoped table:
      // users, sessions, accounts, categories, commitments, amounts, overrides.
      // No soft delete, per Article VIII.
      await ctx.db
        .delete(schema.workspaces)
        .where(eq(schema.workspaces.id, ctx.session.workspaceId));

      // Feature 013, FR-008: the counts belong to no workspace, so the cascade
      // does not reach them. In the same transaction: all of it or nothing.
      await deleteRateLimits(ctx.db, [user.email, ctx.session.userId]);

      // Append account_deleted with null workspace_id and user_id so the
      // retained audit row carries no personal data (FR-006, Article VIII).
      const ipHash = ctx.ip !== null ? hashIp(ctx.ip) : null;
      await ctx.db.execute(
        sql`insert into "audit_events" ("workspace_id", "user_id", "type", "ip_hash", "detail")
            values (null, null, 'account_deleted', ${ipHash}, '{}'::jsonb)`,
      );

      // Clear the session cookie so the browser does not reuse a now-dead session.
      ctx.clearSessionCookie?.();
      ctx.clearBrowserCopies?.();

      return { ok: true as const };
    }),
});
