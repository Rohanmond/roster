import { createHash, randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type { CurrentUser } from "@roster/shared";

export const SESSION_DAYS = 7;

/** The cookie carries this. The database only ever sees its hash. */
export function newSessionId(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionId(sessionId: string): Buffer {
  return createHash("sha256").update(sessionId).digest();
}

export interface UserRow {
  id: string;
  account_id: string;
  name: string;
  email: string;
  password_hash: string;
}

export async function findUserByEmail(db: Pool | PoolClient, email: string) {
  const { rows } = await db.query<UserRow>(
    "SELECT id, account_id, name, email, password_hash FROM users WHERE lower(email) = lower($1)",
    [email],
  );
  return rows[0] ?? null;
}

export async function insertUser(
  db: Pool | PoolClient,
  input: {
    accountId: string;
    name: string;
    email: string;
    passwordHash: string;
  },
) {
  const { rows } = await db.query<UserRow>(
    `INSERT INTO users (account_id, name, email, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, account_id, name, email, password_hash`,
    [input.accountId, input.name, input.email, input.passwordHash],
  );
  return rows[0]!;
}

export async function insertSession(
  db: Pool | PoolClient,
  sessionId: string,
  userId: string,
) {
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.query(
    "INSERT INTO sessions (id_hash, user_id, expires_at) VALUES ($1, $2, $3)",
    [hashSessionId(sessionId), userId, expiresAt],
  );
  return expiresAt;
}

/** One query: the session must exist and not have expired. */
export async function findUserBySessionId(
  db: Pool | PoolClient,
  sessionId: string,
): Promise<CurrentUser | null> {
  const { rows } = await db.query<{
    id: string;
    account_id: string;
    name: string;
    email: string;
  }>(
    `SELECT u.id, u.account_id, u.name, u.email
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id_hash = $1 AND s.expires_at > now()`,
    [hashSessionId(sessionId)],
  );
  const row = rows[0];
  return row
    ? {
        id: row.id,
        accountId: row.account_id,
        name: row.name,
        email: row.email,
      }
    : null;
}

export async function deleteSession(db: Pool | PoolClient, sessionId: string) {
  await db.query("DELETE FROM sessions WHERE id_hash = $1", [
    hashSessionId(sessionId),
  ]);
}
