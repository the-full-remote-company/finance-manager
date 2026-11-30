import { amountInForce, formatMonth, monthOfIsoDate } from "@finance/core";
import { eq, schema } from "@finance/db";
import { z } from "zod";
import { appError, notFound, toTrpcError } from "../errors.js";
import { isUniqueViolation } from "../pg-errors.js";
import { dateSchema, moneySchema } from "../schemas/primitives.js";
import { protectedProcedure, router } from "../trpc.js";

/**
 * `amounts`, per contracts/procedures.md. Manages the effective-dated amount
 * history of a commitment.
 *
 * LAST_AMOUNT (FR-011): a commitment must always have at least one amount.
 * AMOUNT_GAP (FR-011): removing an amount must not leave the commitment's
 * earliest active months without an amount in force.
 * EFFECTIVE_MONTH_TAKEN (FR-024, edge case): two amounts in the same calendar
 * month are forbidden — `effectiveMonth` is what matters, not the day.
 */
export const amountsRouter = router({
  add: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/amounts", tags: ["amounts"] } })
    .input(
      z.object({
        commitmentId: z.uuid(),
        effectiveFrom: dateSchema,
        amount: moneySchema,
      }),
    )
    .output(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Verify commitment exists in this workspace — RLS makes cross-workspace
      // lookups indistinguishable from not-found.
      const [commitment] = await ctx.db
        .select({ id: schema.commitments.id })
        .from(schema.commitments)
        .where(eq(schema.commitments.id, input.commitmentId));
      if (!commitment) throw toTrpcError(notFound());

      const effectiveMonth = monthOfIsoDate(input.effectiveFrom);

      try {
        const [inserted] = await ctx.db
          .insert(schema.commitmentAmounts)
          .values({
            workspaceId: ctx.session.workspaceId,
            commitmentId: input.commitmentId,
            effectiveFrom: input.effectiveFrom,
            amountMinor: input.amount.minor,
            currency: input.amount.currency,
          })
          .returning({ id: schema.commitmentAmounts.id });

        if (!inserted) throw new Error("insert returned no row");
        return { id: inserted.id };
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw toTrpcError(
            appError("EFFECTIVE_MONTH_TAKEN", { month: formatMonth(effectiveMonth) }),
          );
        }
        throw error;
      }
    }),

  update: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/amounts/update", tags: ["amounts"] } })
    .input(
      z.object({
        id: z.uuid(),
        effectiveFrom: dateSchema.optional(),
        amount: moneySchema.optional(),
      }),
    )
    .output(z.object({ ok: z.literal(true) }))
    .mutation(async ({ ctx, input }) => {
      const [existing] = await ctx.db
        .select({
          id: schema.commitmentAmounts.id,
          commitmentId: schema.commitmentAmounts.commitmentId,
          effectiveFrom: schema.commitmentAmounts.effectiveFrom,
          amountMinor: schema.commitmentAmounts.amountMinor,
          currency: schema.commitmentAmounts.currency,
        })
        .from(schema.commitmentAmounts)
        .where(eq(schema.commitmentAmounts.id, input.id));
      if (!existing) throw toTrpcError(notFound());

      const newEffectiveFrom = input.effectiveFrom ?? existing.effectiveFrom;
      const newAmountMinor = input.amount?.minor ?? existing.amountMinor;
      const newCurrency = input.amount?.currency ?? existing.currency;
      const effectiveMonth = monthOfIsoDate(newEffectiveFrom);

      try {
        await ctx.db
          .update(schema.commitmentAmounts)
          .set({
            effectiveFrom: newEffectiveFrom,
            amountMinor: newAmountMinor,
            currency: newCurrency,
          })
          .where(eq(schema.commitmentAmounts.id, input.id));

        return { ok: true as const };
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw toTrpcError(
            appError("EFFECTIVE_MONTH_TAKEN", { month: formatMonth(effectiveMonth) }),
          );
        }
        throw error;
      }
    }),

  remove: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/amounts/remove", tags: ["amounts"] } })
    .input(z.object({ id: z.uuid() }))
    .output(z.object({ ok: z.literal(true) }))
    .mutation(async ({ ctx, input }) => {
      const [amountRow] = await ctx.db
        .select({
          id: schema.commitmentAmounts.id,
          commitmentId: schema.commitmentAmounts.commitmentId,
        })
        .from(schema.commitmentAmounts)
        .where(eq(schema.commitmentAmounts.id, input.id));
      if (!amountRow) throw toTrpcError(notFound());

      // Need the commitment's startMonth to check for a gap.
      const [commitment] = await ctx.db
        .select({ startMonth: schema.commitments.startMonth })
        .from(schema.commitments)
        .where(eq(schema.commitments.id, amountRow.commitmentId));
      if (!commitment || commitment.startMonth === null) throw toTrpcError(notFound());

      const allAmounts = await ctx.db
        .select({
          id: schema.commitmentAmounts.id,
          effectiveMonth: schema.commitmentAmounts.effectiveMonth,
        })
        .from(schema.commitmentAmounts)
        .where(eq(schema.commitmentAmounts.commitmentId, amountRow.commitmentId));

      if (allAmounts.length <= 1) {
        throw toTrpcError(appError("LAST_AMOUNT"));
      }

      // Simulate removal: would the start month still be covered?
      const remaining = allAmounts
        .filter((a) => a.id !== input.id)
        .map((a) => ({ effectiveMonth: a.effectiveMonth ?? 0 }));

      const startMonth = commitment.startMonth;
      if (amountInForce(remaining, startMonth) === null) {
        throw toTrpcError(
          appError("AMOUNT_GAP", { firstUncoveredMonth: formatMonth(startMonth) }),
        );
      }

      await ctx.db
        .delete(schema.commitmentAmounts)
        .where(eq(schema.commitmentAmounts.id, input.id));

      return { ok: true as const };
    }),
});
