import { afterEach, describe, expect, it, vi } from "vitest";
import { createPool, type Pool } from "../src/client.js";
import { closePools, ownerDatabase } from "./support/database.js";
import { sql } from "drizzle-orm";

/**
 * Feature 012, T004. A hosted database closes idle connections when it goes to sleep. `pg` reports
 * that as an `error` event on the pool, and an event without a listener ends the process.
 */
const APP_URL = process.env.DATABASE_URL ?? "postgres://app:app@localhost:5432/finance";

describe("a connection that the database closes while it is idle", () => {
  let pool: Pool | undefined;

  afterEach(async () => {
    vi.restoreAllMocks();
    await pool?.end();
    pool = undefined;
    await closePools();
  });

  it("does not end the process, logs only a code, and the next query connects again", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    pool = createPool({ connectionString: APP_URL, max: 1 });

    const first = await pool.query<{ pid: number }>("select pg_backend_pid() as pid");
    const pid = first.rows[0]?.pid;

    const removed = new Promise((resolve) => pool?.once("remove", resolve));
    await ownerDatabase().execute(sql`select pg_terminate_backend(${pid})`);
    await removed;
    await vi.waitFor(() => {
      expect(log).toHaveBeenCalled();
    });

    // 57P01 is PostgreSQL's code for "terminating connection due to administrator command".
    expect(log.mock.calls).toEqual([["[db] idle connection lost (57P01)"]]);

    const second = await pool.query<{ pid: number }>("select pg_backend_pid() as pid");
    expect(second.rows[0]?.pid).not.toBe(pid);
  });

  it("logs no address when the error carries one", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    pool = createPool({ connectionString: APP_URL });
    const error = Object.assign(new Error("connect ETIMEDOUT 203.0.113.7:5432"), {
      code: "ETIMEDOUT",
      address: "203.0.113.7",
    });

    pool.emit("error", error, {});

    expect(log.mock.calls).toEqual([["[db] idle connection lost (ETIMEDOUT)"]]);
  });
});
