import {
  checkOverrideMonth,
  dueMonthsInRange,
  formatMonth,
  monthOfIsoDate,
} from "@finance/core";
import { eq, schema, sql } from "@finance/db";
import { z } from "zod";
import { appError, notFound, toTrpcError } from "../errors.js";
import { monthSchema, moneySchema } from "../schemas/primitives.js";
import { protectedProcedure, router } from "../trpc.js";

/**
 * `overrides`, per contracts/procedures.md. An override replaces the charge
 * for one specific month of one commitment.
 *
 * MONTH_NOT_ACTIVE (FR-024): the month must lie within the commitment's active
 * window.
 * MONTH_NOT_DUE (FR-024, OQ-1): for non-monthly commitments, the month must
 * be a due month — an override replaces a charge and a non-due month has no
 * charge to replace.
 *
 * `overrides.set` is an upsert on (commitmentId, month), so a second call for
 * the same month replaces the first amount with no duplicate (edge case).
 */

/** The rolling window used to populate MONTH_NOT_DUE's dueMonths list. */
function horizonBounds(currentMonth: number): { from: number; to: number } {
  return { from: currentMonth - 12, to: currentMonth + 11 };
}

export const overridesRouter = router({
  set: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/overrides", tags: ["overrides"] } })
    .input(
      z.object({
        commitmentId: z.uuid(),
        month: monthSchema,
        amount: moneySchema,
      }),
    )
    .output(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const [commitment] = await ctx.db
        .select({
          startMonth: schema.commitments.startMonth,
          endMonth: schema.commitments.endMonth,
          rhythm: schema.commitments.rhythm,
          anchorMonth: schema.commitments.anchorMonth,
        })
        .from(schema.commitments)
        .where(eq(schema.commitments.id, input.commitmentId));
      if (!commitment || commitment.startMonth === null) throw toTrpcError(notFound());

      const check = checkOverrideMonth(
        input.month,
        commitment.startMonth,
        commitment.endMonth,
        commitment.rhythm,
        commitment.anchorMonth,
      );

      if (check === "MONTH_NOT_ACTIVE") {
        throw toTrpcError(
          appError("MONTH_NOT_ACTIVE", {
            activeFrom: formatMonth(commitment.startMonth),
            activeTo: commitment.endMonth !== null ? formatMonth(commitment.endMonth) : null,
          }),
        );
      }

      if (check === "MONTH_NOT_DUE") {
        const currentMonth = monthOfIsoDate(new Date().toISOString().slice(0, 10));
        const { from, to } = horizonBounds(currentMonth);
        const dueMonths = dueMonthsInRange(
          from,
          to,
          commitment.rhythm,
          commitment.anchorMonth,
          commitment.startMonth,
          commitment.endMonth,
        );
        throw toTrpcError(
          appError("MONTH_NOT_DUE", { dueMonths: dueMonths.map(formatMonth) }),
        );
      }

      // Upsert: on conflict for (commitmentId, month), update the amount.
      const [row] = await ctx.db
        .insert(schema.amountOverrides)
        .values({
          workspaceId: ctx.session.workspaceId,
          commitmentId: input.commitmentId,
          month: input.month,
          amountMinor: input.amount.minor,
          currency: input.amount.currency,
        })
        .onConflictDoUpdate({
          target: [schema.amountOverrides.commitmentId, schema.amountOverrides.month],
          set: {
            amountMinor: input.amount.minor,
            currency: input.amount.currency,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: schema.amountOverrides.id });

      if (!row) throw new Error("insert returned no row");
      return { id: row.id };
    }),

  remove: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/overrides/remove", tags: ["overrides"] } })
    .input(z.object({ id: z.uuid() }))
    .output(z.object({ ok: z.literal(true) }))
    .mutation(async ({ ctx, input }) => {
      const [override] = await ctx.db
        .select({ id: schema.amountOverrides.id })
        .from(schema.amountOverrides)
        .where(eq(schema.amountOverrides.id, input.id));
      if (!override) throw toTrpcError(notFound());

      await ctx.db
        .delete(schema.amountOverrides)
        .where(eq(schema.amountOverrides.id, input.id));

      return { ok: true as const };
    }),
});
