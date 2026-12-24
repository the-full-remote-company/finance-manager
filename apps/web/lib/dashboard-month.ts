import type { trpc } from "./trpc/browser.js";

/** The figures of one month, as the API returns them to the overview and the plan. */
export type DashboardMonth = Awaited<ReturnType<typeof trpc.dashboard.month.query>>;

export type MoneyOut = DashboardMonth["income"]["total"];

/** An amount as it comes from the API, for calculating and showing it. */
export function toMoney({ minor, currency }: MoneyOut): { minor: bigint; currency: string } {
  return { minor: BigInt(minor), currency };
}
