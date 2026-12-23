import {
  formatMonth,
  monthOfIsoDate,
  transfersForMonth,
  type TransferAmount,
  type TransferCommitment,
  type TransferOverride,
} from "@finance/core";
import { and, eq, inArray, isNotNull, schema } from "@finance/db";
import { z } from "zod";
import { appError, toTrpcError } from "../errors.js";
import { monthSchema, moneyOut } from "../schemas/primitives.js";
import { protectedProcedure, router } from "../trpc.js";

/**
 * `transfers`, per contracts/procedures.md. Always cash-view (OQ-2):
 * a transfer instructs moving money actually due this month; a smoothed figure
 * would instruct moving money not yet due.
 */

const WORKSPACE_CURRENCY = "EUR";

function horizonWindow(currentMonth: number): { firstMonth: number; lastMonth: number } {
  return { firstMonth: currentMonth - 12, lastMonth: currentMonth + 11 };
}

function currentMonthIndex(): number {
  return monthOfIsoDate(new Date().toISOString().slice(0, 10));
}

const moneyOutSchema = z.object({ minor: z.string(), currency: z.string() });

const lineOutput = z.object({
  commitmentId: z.string(),
  name: z.string(),
  sourceAccountId: z.string(),
  sourceAccountName: z.string(),
  sharePercent: z.number().int(),
  fullAmount: moneyOutSchema,
  amount: moneyOutSchema,
});

const destinationOutput = z.object({
  accountId: z.string(),
  accountName: z.string(),
  total: moneyOutSchema,
  lines: z.array(lineOutput),
});

export const transfersRouter = router({
  month: protectedProcedure
    .meta({ openapi: { method: "GET", path: "/transfers/month", tags: ["transfers"] } })
    .input(z.object({ month: monthSchema }))
    .output(
      z.object({
        month: z.string(),
        currency: z.string(),
        destinations: z.array(destinationOutput),
        retrievedAt: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const currentMonth = currentMonthIndex();
      const { firstMonth, lastMonth } = horizonWindow(currentMonth);
      if (input.month < firstMonth || input.month > lastMonth) {
        throw toTrpcError(
          appError("MONTH_OUT_OF_HORIZON", {
            firstMonth: formatMonth(firstMonth),
            lastMonth: formatMonth(lastMonth),
          }),
        );
      }

      // Load commitments that have a transfer destination. RLS already scopes
      // every row to the caller's workspace.
      const commitmentRows = await ctx.db
        .select({
          id: schema.commitments.id,
          name: schema.commitments.name,
          sourceAccountId: schema.commitments.sourceAccountId,
          transferAccountId: schema.commitments.transferAccountId,
          sharePercent: schema.commitments.sharePercent,
          rhythm: schema.commitments.rhythm,
          anchorMonth: schema.commitments.anchorMonth,
          startMonth: schema.commitments.startMonth,
          endMonth: schema.commitments.endMonth,
        })
        .from(schema.commitments)
        .where(isNotNull(schema.commitments.transferAccountId));

      if (commitmentRows.length === 0) {
        return {
          month: formatMonth(input.month),
          currency: WORKSPACE_CURRENCY,
          destinations: [],
          retrievedAt: new Date().toISOString(),
        };
      }

      // Collect the unique account IDs we need names for, then fetch once.
      const accountIdSet = new Set<string>();
      for (const row of commitmentRows) {
        accountIdSet.add(row.sourceAccountId);
        if (row.transferAccountId) accountIdSet.add(row.transferAccountId);
      }
      const accountIds = [...accountIdSet];

      const accountRows = await ctx.db
        .select({ id: schema.accounts.id, name: schema.accounts.name })
        .from(schema.accounts)
        .where(inArray(schema.accounts.id, accountIds));

      const accountNames = new Map(accountRows.map((a) => [a.id, a.name]));

      const commitmentIds = commitmentRows.map((r) => r.id);

      const amountRows = await ctx.db
        .select({
          commitmentId: schema.commitmentAmounts.commitmentId,
          effectiveMonth: schema.commitmentAmounts.effectiveMonth,
          amountMinor: schema.commitmentAmounts.amountMinor,
          currency: schema.commitmentAmounts.currency,
        })
        .from(schema.commitmentAmounts)
        .where(inArray(schema.commitmentAmounts.commitmentId, commitmentIds));

      const overrideRows = await ctx.db
        .select({
          commitmentId: schema.amountOverrides.commitmentId,
          month: schema.amountOverrides.month,
          amountMinor: schema.amountOverrides.amountMinor,
          currency: schema.amountOverrides.currency,
        })
        .from(schema.amountOverrides)
        .where(
          and(
            inArray(schema.amountOverrides.commitmentId, commitmentIds),
            eq(schema.amountOverrides.month, input.month),
          ),
        );

      const commitments: TransferCommitment[] = commitmentRows
        .filter(
          (row): row is typeof row & { startMonth: number; transferAccountId: string } =>
            row.startMonth !== null && row.transferAccountId !== null,
        )
        .map((row) => ({
          id: row.id,
          name: row.name,
          sourceAccountId: row.sourceAccountId,
          sourceAccountName: accountNames.get(row.sourceAccountId) ?? "",
          transferAccountId: row.transferAccountId,
          transferAccountName: accountNames.get(row.transferAccountId) ?? "",
          sharePercent: row.sharePercent,
          rhythm: row.rhythm,
          anchorMonth: row.anchorMonth,
          startMonth: row.startMonth,
          endMonth: row.endMonth,
        }));

      const amounts: TransferAmount[] = amountRows
        .filter((row) => row.effectiveMonth !== null)
        .map((row) => ({
          commitmentId: row.commitmentId,
          effectiveMonth: row.effectiveMonth as number,
          amountMinor: row.amountMinor,
          currency: row.currency,
        }));

      const overrides: TransferOverride[] = overrideRows.map((row) => ({
        commitmentId: row.commitmentId,
        month: row.month,
        amountMinor: row.amountMinor,
        currency: row.currency,
      }));

      const result = transfersForMonth({
        month: input.month,
        currency: WORKSPACE_CURRENCY,
        commitments,
        amounts,
        overrides,
      });

      return {
        month: formatMonth(result.month),
        currency: result.currency,
        destinations: result.destinations.map((dest) => ({
          accountId: dest.accountId,
          accountName: dest.accountName,
          total: moneyOut(dest.total),
          lines: dest.lines.map((line) => ({
            commitmentId: line.commitmentId,
            name: line.name,
            sourceAccountId: line.sourceAccountId,
            sourceAccountName: line.sourceAccountName,
            sharePercent: line.sharePercent,
            fullAmount: moneyOut(line.fullAmount),
            amount: moneyOut(line.amount),
          })),
        })),
        retrievedAt: new Date().toISOString(),
      };
    }),
});
