import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Pool } from "pg";

/** One shared number, so two processes starting together cannot both migrate. */
const LOCK_KEY = 4_173_829_155;

const TRACKING_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version    text PRIMARY KEY,
    name       text NOT NULL,
    checksum   text NOT NULL,
    applied_at timestamptz(3) NOT NULL DEFAULT now()
  )`;

export interface Migration {
  version: string;
  name: string;
  checksum: string;
  sql: string;
}

/** Reads `0001_init.sql` style files and returns them in version order. */
export async function readMigrations(dir: string): Promise<Migration[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  return Promise.all(
    files.map(async (file) => {
      const sql = await readFile(path.join(dir, file), "utf8");
      const [version, ...rest] = path.basename(file, ".sql").split("_");
      if (!version)
        throw new Error(`Migration file has no version prefix: ${file}`);

      return {
        version,
        name: rest.join("_"),
        checksum: createHash("sha256").update(sql).digest("hex"),
        sql,
      };
    }),
  );
}

/** Applies every migration not yet recorded. Returns the versions it applied. */
export async function migrate(pool: Pool, dir: string): Promise<string[]> {
  const migrations = await readMigrations(dir);
  const applied: string[] = [];

  const client = await pool.connect();
  try {
    // Lock first. CREATE TABLE IF NOT EXISTS is not safe when run concurrently:
    // two sessions can both see "no table" and the second fails on pg_type.
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query(TRACKING_TABLE);

    const { rows } = await client.query<{ version: string; checksum: string }>(
      "SELECT version, checksum FROM schema_migrations",
    );
    const recorded = new Map(rows.map((row) => [row.version, row.checksum]));

    for (const migration of migrations) {
      const previous = recorded.get(migration.version);

      if (previous !== undefined) {
        if (previous !== migration.checksum) {
          throw new Error(
            `Migration ${migration.version} changed after it was applied. ` +
              `Add a new migration instead of editing this one.`,
          );
        }
        continue;
      }

      // The file and its record land together, so a failure leaves no half-applied schema.
      await client.query("BEGIN");
      try {
        await client.query(migration.sql);
        await client.query(
          "INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)",
          [migration.version, migration.name, migration.checksum],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }

      applied.push(migration.version);
    }

    return applied;
  } finally {
    await client
      .query("SELECT pg_advisory_unlock($1)", [LOCK_KEY])
      .catch(() => undefined);
    client.release();
  }
}
