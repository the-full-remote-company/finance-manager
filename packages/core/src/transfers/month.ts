import { amountInForce } from "../commitment/schedule.js";
import { applyShare } from "../money/apply-share.js";
import { money, sumMoney, type Money } from "../money/money.js";
import { isDueMonth, type Rhythm } from "../projection/index.js";
import { isActiveInMonth } from "../time/activity-window.js";

/**
 * A commitment that routes part of its charge to another account.
 * The caller (API layer) excludes commitments without a transfer destination
 * before building this list, so `transferAccountId` is always present (FR-038).
 */
export interface TransferCommitment {
  readonly id: string;
  readonly name: string;
  readonly sourceAccountId: string;
  readonly sourceAccountName: string;
  readonly transferAccountId: string;
  readonly transferAccountName: string;
  readonly sharePercent: number;
  readonly rhythm: Rhythm;
  readonly anchorMonth: number | null;
  readonly startMonth: number;
  readonly endMonth: number | null;
}

export interface TransferAmount {
  readonly commitmentId: string;
  readonly effectiveMonth: number;
  readonly amountMinor: bigint;
  readonly currency: string;
}

export interface TransferOverride {
  readonly commitmentId: string;
  readonly month: number;
  readonly amountMinor: bigint;
  readonly currency: string;
}

export interface TransferInput {
  readonly month: number;
  readonly currency: string;
  readonly commitments: readonly TransferCommitment[];
  readonly amounts: readonly TransferAmount[];
  readonly overrides: readonly TransferOverride[];
}

export interface TransferLine {
  readonly commitmentId: string;
  readonly name: string;
  readonly sourceAccountId: string;
  readonly sourceAccountName: string;
  readonly sharePercent: number;
  /** The full charge for the month, before the share is applied. */
  readonly fullAmount: Money;
  /** `applyShare(fullAmount, sharePercent)` — half-up, per FR-039 / FR-039a. */
  readonly amount: Money;
}

export interface TransferDestination {
  readonly accountId: string;
  readonly accountName: string;
  /** Plain sum of `lines[].amount` — not recomputed from full amounts (FR-039b). */
  readonly total: Money;
  readonly lines: readonly TransferLine[];
}

export interface TransfersMonth {
  readonly month: number;
  readonly currency: string;
  readonly destinations: readonly TransferDestination[];
}

function resolveFullAmount(
  commitmentId: string,
  month: number,
  amounts: readonly TransferAmount[],
  overrides: readonly TransferOverride[],
  currency: string,
): Money {
  const override = overrides.find(
    (o) => o.commitmentId === commitmentId && o.month === month,
  );
  if (override) return money(override.amountMinor, override.currency);

  const forCommitment = amounts.filter((a) => a.commitmentId === commitmentId);
  const inForce = amountInForce(forCommitment, month);
  if (inForce) return money(inForce.amountMinor, inForce.currency);

  return money(0n, currency);
}

/**
 * Computes per-destination transfer instructions for `month`, always from the
 * cash view (OQ-2: a transfer instructs moving money actually due this month;
 * a smoothed share would instruct moving money not yet due).
 *
 * FR-038: `TransferCommitment` unconditionally carries `transferAccountId` —
 * the exclusion of commitments without a destination is enforced by the caller.
 *
 * FR-039 / FR-039a: each `line.amount` is `applyShare(fullAmount, sharePercent)`,
 * rounded half-up at the moment of application.
 *
 * FR-039b: `total` is the plain sum of the already-rounded `lines[].amount`
 * values and may therefore exceed the exact mathematical total when several
 * lines round up — the spec accepts this because every displayed line must be
 * individually transferable.
 */
export function transfersForMonth(input: TransferInput): TransfersMonth {
  const { month, currency, commitments, amounts, overrides } = input;

  const byDestination = new Map<
    string,
    { accountName: string; lines: TransferLine[] }
  >();

  for (const commitment of commitments) {
    if (
      !isActiveInMonth(month, commitment.startMonth, commitment.endMonth) ||
      !isDueMonth(month, commitment.rhythm, commitment.anchorMonth)
    ) {
      continue;
    }

    const fullAmount = resolveFullAmount(
      commitment.id,
      month,
      amounts,
      overrides,
      currency,
    );

    const shareMinor = applyShare(fullAmount.minor, commitment.sharePercent);
    const amount = money(shareMinor, fullAmount.currency);

    const bucket = byDestination.get(commitment.transferAccountId) ?? {
      accountName: commitment.transferAccountName,
      lines: [],
    };
    bucket.lines.push({
      commitmentId: commitment.id,
      name: commitment.name,
      sourceAccountId: commitment.sourceAccountId,
      sourceAccountName: commitment.sourceAccountName,
      sharePercent: commitment.sharePercent,
      fullAmount,
      amount,
    });
    byDestination.set(commitment.transferAccountId, bucket);
  }

  const destinations: TransferDestination[] = [];
  for (const [accountId, bucket] of byDestination) {
    const total = sumMoney(
      bucket.lines.map((l) => l.amount),
      currency,
    );
    destinations.push({
      accountId,
      accountName: bucket.accountName,
      total,
      lines: bucket.lines,
    });
  }

  return { month, currency, destinations };
}
