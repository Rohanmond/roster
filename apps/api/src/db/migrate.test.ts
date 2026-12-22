import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate } from "./migrate.js";
import { resetSchema, testPool } from "../test-database.js";

const MIGRATIONS = path.join(import.meta.dirname, "..", "..", "migrations");

const pool = testPool();

const reset = () => resetSchema(pool);

beforeEach(reset);
afterAll(async () => {
  await pool.end();
});

describe("the migration runner", () => {
  it("creates the tables and records the version, then does nothing on a second run", async () => {
    const first = await migrate(pool, MIGRATIONS);
    expect(first).toEqual(["0001", "0002", "0003", "0004"]);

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

describe("five runners starting together on an empty database", () => {
  it("all succeed, and each migration is applied once", async () => {
    // Five pools, each already connected, so the runners really overlap in
    // Postgres. One shared pool tends to run them one after another.
    for (let round = 0; round < 3; round++) {
      await reset();
      const pools = Array.from({ length: 5 }, () => testPool());
      await Promise.all(pools.map((p) => p.query("SELECT 1")));
      const results = await Promise.allSettled(
        pools.map((p) => migrate(p, MIGRATIONS)),
      );
      await Promise.all(pools.map((p) => p.end()));

      expect(results.map((r) => r.status)).toEqual(Array(5).fill("fulfilled"));
      const applied = results.flatMap((r) =>
        r.status === "fulfilled" ? r.value : [],
      );
      expect(applied.sort()).toEqual(["0001", "0002", "0003", "0004"]);
    }
  });
});
