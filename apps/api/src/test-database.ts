import { Pool } from "pg";

/** For the API tests only. Not a test file itself, and never imported by the server. */

const DEFAULT_URL = "postgres://roster:roster@localhost:5433/roster_test";

/** A test database is named `..._test`. Nothing else may be wiped. */
const DISPOSABLE = /_test$/;

export function testPool(): Pool {
  return new Pool({
    connectionString: process.env["TEST_DATABASE_URL"] ?? DEFAULT_URL,
  });
}

/**
 * The one place tests empty a database. It reads the name of the database the
 * pool is really connected to and refuses unless it ends in `_test`, so a
 * wrong TEST_DATABASE_URL (pointing at the dev database) fails loudly instead
 * of dropping its tables.
 */
export async function resetSchema(pool: Pool): Promise<void> {
  const { rows } = await pool.query<{ name: string }>(
    "SELECT current_database() AS name",
  );
  const name = rows[0]?.name ?? "";
  if (!DISPOSABLE.test(name)) {
    throw new Error(
      `Refusing to reset "${name}": a test database must be named "..._test". Check TEST_DATABASE_URL.`,
    );
  }
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
}
