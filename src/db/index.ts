import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

declare global {
  var _airbasePostgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._airbasePostgresPool) {
    global._airbasePostgresPool = new Pool({
      host: process.env["SQL_HOST"],
      user: process.env["SQL_USER"],
      password: process.env["SQL_PASSWORD"],
      database: process.env["SQL_DB_NAME"],
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._airbasePostgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._airbasePostgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
