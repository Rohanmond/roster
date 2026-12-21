import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { resetSchema } from "./test-database.js";

/** A pool that answers `current_database()` with `name` and records every query. */
function poolNamed(name: string) {
  const query = vi.fn(async (sql: string) =>
    sql.includes("current_database") ? { rows: [{ name }] } : { rows: [] },
  );
  return { pool: { query } as unknown as Pool, query };
}

describe("resetSchema", () => {
  it("empties a database named ..._test", async () => {
    const { pool, query } = poolNamed("roster_test");
    await resetSchema(pool);
    expect(query).toHaveBeenCalledWith(
      "DROP SCHEMA public CASCADE; CREATE SCHEMA public",
    );
  });

  it.each(["roster", "postgres", "roster_test_backup", "production"])(
    "refuses %s and drops nothing",
    async (name) => {
      const { pool, query } = poolNamed(name);
      await expect(resetSchema(pool)).rejects.toThrow(/Refusing to reset/);
      expect(query).toHaveBeenCalledTimes(1); // only the name lookup
    },
  );
});
