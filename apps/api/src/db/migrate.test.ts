import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Pool } from "pg";
import { migrate } from "./migrate.js";

const MIGRATIONS = path.join(import.meta.dirname, "..", "..", "migrations");

const pool = new Pool({
  connectionString:
    process.env["TEST_DATABASE_URL"] ??
    "postgres://roster:roster@localhost:5433/roster_test",
});

async function resetSchema(): Promise<void> {
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
}

beforeEach(resetSchema);
afterAll(async () => {
  await pool.end();
});

describe("the migration runner", () => {
  it("creates the tables and records the version, then does nothing on a second run", async () => {
    const first = await migrate(pool, MIGRATIONS);
    expect(first).toEqual(["0001", "0002"]);

    const { rows: tables } = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`,
    );
    expect(tables.map((t) => t.table_name)).toEqual([
      "contact_activity",
      "contact_tags",
      "contacts",
      "schema_migrations",
      "sessions",
      "tags",
      "users",
    ]);

    const second = await migrate(pool, MIGRATIONS);
    expect(second).toEqual([]);
  });

  it("refuses to run when an applied migration has been edited", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "roster-migrations-"));
    const file = path.join(dir, "0001_probe.sql");

    await writeFile(file, "CREATE TABLE probe (id integer);");
    expect(await migrate(pool, dir)).toEqual(["0001"]);

    await writeFile(file, "CREATE TABLE probe (id bigint);");
    await expect(migrate(pool, dir)).rejects.toThrow(
      /changed after it was applied/,
    );
  });
});
