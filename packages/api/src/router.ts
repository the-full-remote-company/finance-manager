import { accountsRouter } from "./routers/accounts.js";
import { amountsRouter } from "./routers/amounts.js";
import { authRouter } from "./routers/auth.js";
import { categoriesRouter } from "./routers/categories.js";
import { commitmentsRouter } from "./routers/commitments.js";
import { dashboardRouter } from "./routers/dashboard.js";
import { dataRightsRouter } from "./routers/dataRights.js";
import { healthRouter } from "./routers/health.js";
import { overridesRouter } from "./routers/overrides.js";
import { transfersRouter } from "./routers/transfers.js";
import { router } from "./trpc.js";

/**
 * The application router. Routers are added here as their tasks land; the
 * OpenAPI document is generated from exactly this object, so a procedure that
 * is not mounted here does not exist as far as any client is concerned.
 */
export const appRouter = router({
  health: healthRouter,
  auth: authRouter,
  accounts: accountsRouter,
  amounts: amountsRouter,
  categories: categoriesRouter,
  commitments: commitmentsRouter,
  dashboard: dashboardRouter,
  dataRights: dataRightsRouter,
  overrides: overridesRouter,
  transfers: transfersRouter,
});

export type AppRouter = typeof appRouter;
