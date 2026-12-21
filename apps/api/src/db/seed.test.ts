import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import path from "node:path";
import { migrate } from "./migrate.js";
import { ACCOUNT_ID, DEMO_USERS, TAG_NAMES, seed } from "./seed.js";
import { resetSchema, testPool } from "../test-database.js";

const MIGRATIONS = path.join(import.meta.dirname, "..", "..", "migrations");

const pool = testPool();

beforeEach(async () => {
  await resetSchema(pool);
  await migrate(pool, MIGRATIONS);
});
afterAll(async () => {
  await pool.end();
});

describe("the seed", () => {
  it("creates the four tags, two users and the contacts", async () => {
    const counts = await seed(pool, 200);

    expect(counts.users).toBe(DEMO_USERS.length);
    expect(counts.tags).toBe(TAG_NAMES.length);
    expect(counts.contacts).toBe(200);
    expect(counts.contactTags).toBeGreaterThan(0);

    const { rows } = await pool.query<{ name: string }>(
      "SELECT name FROM tags WHERE account_id = $1 ORDER BY name",
      [ACCOUNT_ID],
    );
    expect(rows.map((r) => r.name)).toEqual([...TAG_NAMES].sort());
  });

  it("gives every contact an email the app itself accepts, accents included", async () => {
    await seed(pool, 400);
    const { rows } = await pool.query<{ email: string }>(
      "SELECT email FROM contacts WHERE email IS NOT NULL",
    );
    const rejected = rows.filter(
      (r) => !z.string().email().safeParse(r.email).success,
    );
    expect(rejected).toEqual([]);
  });

  it("includes contacts with no email and no phone, because those break sorting and uniqueness", async () => {
    await seed(pool, 200);

    const { rows } = await pool.query<{ no_email: string; no_phone: string }>(
      `SELECT count(*) FILTER (WHERE email IS NULL) AS no_email,
              count(*) FILTER (WHERE phone IS NULL) AS no_phone
       FROM contacts WHERE account_id = $1`,
      [ACCOUNT_ID],
    );
    expect(Number(rows[0]?.no_email)).toBeGreaterThan(0);
    expect(Number(rows[0]?.no_phone)).toBeGreaterThan(0);
  });

  it("adds nothing on a second run", async () => {
    const first = await seed(pool, 200);
    const second = await seed(pool, 200);

    expect(second).toEqual(first);
  });

  it("stores a verifiable argon2id hash and never the password", async () => {
    await seed(pool, 50);

    const { rows } = await pool.query<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE lower(email) = lower($1)",
      [DEMO_USERS[0].email],
    );
    const stored = rows[0]?.password_hash ?? "";
    expect(stored).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(stored).not.toContain(DEMO_USERS[0].password);
  });
});
