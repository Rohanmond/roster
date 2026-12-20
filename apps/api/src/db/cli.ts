import path from "node:path";
import { Pool } from "pg";
import { config } from "../config.js";
import { migrate } from "./migrate.js";
import { seed } from "./seed.js";

const MIGRATIONS = path.join(import.meta.dirname, "..", "..", "migrations");

const command = process.argv[2];
const pool = new Pool({ connectionString: config.databaseUrl() });

try {
  if (command === "migrate") {
    const applied = await migrate(pool, MIGRATIONS);
    console.log(
      applied.length ? `Applied: ${applied.join(", ")}` : "Already up to date.",
    );
  } else if (command === "seed") {
    await migrate(pool, MIGRATIONS);
    const counts = await seed(pool);
    console.log(
      `Seeded: ${counts.contacts} contacts, ${counts.tags} tags, ${counts.users} users, ${counts.contactTags} tag links.`,
    );
  } else {
    console.error("Usage: tsx src/db/cli.ts <migrate|seed>");
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
