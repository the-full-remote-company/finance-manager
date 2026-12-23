// The amount-in-force lookup lives in commitment/schedule.ts; this module
// re-exports it under the amounts barrel so US8's T136 has its named home
// and existing callers in aggregate.ts and transfers/month.ts continue to
// resolve from either path.
export { amountInForce, type EffectiveDatedAmount } from "../commitment/schedule.js";
