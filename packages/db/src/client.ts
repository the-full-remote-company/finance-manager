import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema/index.js";

/**
 * The application pool. Connects as the non-owner, non-superuser `app` role,
 * because row level security does not apply to a table owner or a superuser
 * (Article I). Using the owner URL here would disable tenancy silently, which
 * is why the two URLs are separate variables with separate roles.
 */
export type Database = NodePgDatabase<typeof schema>;

// Drizzle passes a NodePgTransaction (a subclass of NodePgDatabase) into db.transaction()
// callbacks. The new @typescript-eslint/no-unsafe-class-instance-assignment rule requires
// annotating parameters with the actual runtime type rather than a structural supertype.
// DBTransaction infers that type directly from Database so we don't reach into drizzle internals.
export type DBTransaction = Parameters<Database["transaction"]>[0] extends (
  tx: infer T,
) => Promise<unknown>
  ? T
  : never;

// Union accepted by any function that is called with both a top-level connection and a
// transaction (e.g. recordAuditEvent, which is called from inside withWorkspace callbacks).
export type Db = Database | DBTransaction;

/** Re-exported so consumers need not depend on `pg` directly. */
export type Pool = pg.Pool;

export interface PoolOptions {
  readonly connectionString?: string;
  readonly max?: number;
}

export function createPool(options: PoolOptions = {}): pg.Pool {
  const connectionString = options.connectionString ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set: the application must connect as the non-owner `app` role",
    );
  }
  const pool = new pg.Pool({ connectionString, max: options.max ?? 10 });
  // A hosted database closes idle connections, for example when it goes to
  // sleep. The pool has already removed the connection when it reports this,
  // and the next query opens a new one. Without a listener, Node ends the
  // process. Only the code is logged: the error itself can carry the address
  // and the password of the database (Article VIII).
  pool.on("error", (error: Error & { code?: unknown }) => {
    const code = typeof error.code === "string" ? error.code : "unknown";
    console.error(`[db] idle connection lost (${code})`);
  });
  return pool;
}

export function createDatabase(pool: pg.Pool): Database {
  return drizzle(pool, { schema });
}
