import { createHash, randomBytes } from "node:crypto";
import type { CurrentUser } from "@roster/shared";
import type { Db } from "../../db/connection.js";

export const SESSION_DAYS = 7;

/** The cookie carries this. The database only ever sees its hash. */
export function newSessionId(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionId(sessionId: string): Buffer {
  return createHash("sha256").update(sessionId).digest();
}

const USER_COLUMNS = [
  "id",
  "account_id",
  "name",
  "email",
  "password_hash",
] as const;

export async function findUserByEmail(db: Db, email: string) {
  const row = await db
    .selectFrom("users")
    .select(USER_COLUMNS)
    .where((eb) =>
      eb(eb.fn("lower", ["email"]), "=", eb.fn("lower", [eb.val(email)])),
    )
    .executeTakeFirst();
  return row ?? null;
}

export async function insertUser(
  db: Db,
  input: {
    accountId: string;
    name: string;
    email: string;
    passwordHash: string;
  },
) {
  return db
    .insertInto("users")
    .values({
      account_id: input.accountId,
      name: input.name,
      email: input.email,
      password_hash: input.passwordHash,
    })
    .returning(USER_COLUMNS)
    .executeTakeFirstOrThrow();
}

export async function insertSession(db: Db, sessionId: string, userId: string) {
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db
    .insertInto("sessions")
    .values({
      id_hash: hashSessionId(sessionId),
      user_id: userId,
      expires_at: expiresAt,
    })
    .execute();
  return expiresAt;
}

/** One query: the session must exist and not have expired. */
export async function findUserBySessionId(
  db: Db,
  sessionId: string,
): Promise<CurrentUser | null> {
  const row = await db
    .selectFrom("sessions as s")
    .innerJoin("users as u", "u.id", "s.user_id")
    .select(["u.id", "u.account_id", "u.name", "u.email"])
    .where("s.id_hash", "=", hashSessionId(sessionId))
    .where("s.expires_at", ">", (eb) => eb.fn("now", []))
    .executeTakeFirst();
  return row
    ? {
        id: row.id,
        accountId: row.account_id,
        name: row.name,
        email: row.email,
      }
    : null;
}

export async function deleteSession(db: Db, sessionId: string) {
  await db
    .deleteFrom("sessions")
    .where("id_hash", "=", hashSessionId(sessionId))
    .execute();
}
