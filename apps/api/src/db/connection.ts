import { Kysely, PostgresDialect } from "kysely";
import type { Pool } from "pg";
import type { Database } from "./schema.js";

/**
 * What every repository takes. A transaction (`Transaction<Database>`) is a
 * `Kysely<Database>` too, so the same repository function works inside one or not.
 */
export type Db = Kysely<Database>;

/** Wraps the pg pool. The pool is still created and closed by its owner. */
export function createDb(pool: Pool): Db {
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
