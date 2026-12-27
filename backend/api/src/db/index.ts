import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export type Row = Record<string, any>;

export interface Queryable {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Db extends Queryable {
  tx<T>(run: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function fromPool(url: string): Db {
  const pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5_000 });
  // A dropped idle connection is replaced on the next query, so it must not stop the API.
  pool.on("error", (e) => console.warn(`Database connection dropped: ${e.message}`));
  const wrap = (c: pg.Pool | pg.PoolClient): Queryable => ({
    query: async (sql, params) => (await c.query(sql, params as any[])).rows as any,
  });
  return {
    ...wrap(pool),
    async tx(run) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const out = await run(wrap(client));
        await client.query("COMMIT");
        return out;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

function fromPglite(dir?: string): Db {
  if (dir) mkdirSync(dir, { recursive: true });
  const lite = new PGlite(dir);
  return {
    query: async (sql, params) => (await lite.query(sql, params as any[])).rows as any,
    tx: (run) =>
      lite.transaction((t) =>
        run({ query: async (sql, params) => (await t.query(sql, params as any[])).rows as any }),
      ) as any,
    close: () => lite.close(),
  };
}

// Applies each .sql file once, in name order.
async function migrate(db: Db) {
  await db.query("CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)");
  const dir = new URL("./migrations/", import.meta.url);
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.tx(async (q) => {
      const claimed = await q.query(
        "INSERT INTO migrations (name) VALUES ($1) ON CONFLICT DO NOTHING RETURNING name",
        [name],
      );
      if (claimed.length === 0) return;
      const sql = readFileSync(new URL(name, dir), "utf8");
      for (const statement of sql.split(/;\s*$/m)) {
        if (statement.trim()) await q.query(statement);
      }
    });
  }
}

// A hosted database can start after the API, so ask again before giving up.
export async function waitForDb(db: Queryable, tries = 20, pauseMs = 2_000) {
  for (let left = tries - 1; ; left--) {
    try {
      await db.query("SELECT 1");
      return;
    } catch (e) {
      if (left <= 0) throw e;
      await new Promise((r) => setTimeout(r, pauseMs));
    }
  }
}

// `memory` is for tests; with no URL the data lives in ./data.
export async function openDb(url?: string, memory = false): Promise<Db> {
  const db = url ? fromPool(url) : fromPglite(memory ? undefined : "./data/pg");
  await waitForDb(db);
  await migrate(db);
  return db;
}
