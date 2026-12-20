import path from "node:path";
import request from "supertest";
import { Pool } from "pg";
import { buildApp } from "./app.js";
import { migrate } from "./db/migrate.js";
import { ACCOUNT_ID, DEMO_USERS, seed } from "./db/seed.js";

/** Shared by the API tests. Not a test file itself. */

export const APP_ORIGIN = "http://localhost:5173";
export const OTHER_ACCOUNT = "00000000-0000-0000-0000-000000000002";
const MIGRATIONS = path.join(import.meta.dirname, "..", "migrations");

export function testPool(): Pool {
  return new Pool({
    connectionString:
      process.env["TEST_DATABASE_URL"] ??
      "postgres://roster:roster@localhost:5433/roster_test",
  });
}

/** A fresh schema with the two users and four tags, and no contacts. */
export async function resetDatabase(pool: Pool): Promise<void> {
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  await migrate(pool, MIGRATIONS);
  await seed(pool, 0);
}

/** A supertest agent signed in as demo user 0 (Rohan) or 1 (Dana). */
export async function signIn(pool: Pool, user: 0 | 1 = 0) {
  const agent = request.agent(buildApp(pool));
  await agent
    .post("/api/auth/sign-in")
    .set("Origin", APP_ORIGIN)
    .send({
      email: DEMO_USERS[user].email,
      password: DEMO_USERS[user].password,
    })
    .expect(200);
  return agent;
}

export type Agent = Awaited<ReturnType<typeof signIn>>;

export interface NewContact {
  first: string;
  last?: string | null;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  account?: string;
}

export async function insertContact(
  pool: Pool,
  c: NewContact,
): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO contacts (account_id, first_name, last_name, email, phone, company)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [
      c.account ?? ACCOUNT_ID,
      c.first,
      c.last ?? null,
      c.email ?? null,
      c.phone ?? null,
      c.company ?? null,
    ],
  );
  return rows[0]!.id;
}

export async function tagId(pool: Pool, name: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    "SELECT id FROM tags WHERE account_id = $1 AND name = $2",
    [ACCOUNT_ID, name],
  );
  return rows[0]!.id;
}

export async function activityCount(
  pool: Pool,
  contactId?: string,
): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    contactId
      ? "SELECT count(*)::int AS n FROM contact_activity WHERE contact_id = $1"
      : "SELECT count(*)::int AS n FROM contact_activity",
    contactId ? [contactId] : [],
  );
  return rows[0]!.n;
}
