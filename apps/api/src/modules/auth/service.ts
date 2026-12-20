import { hash, verify } from "@node-rs/argon2";
import type { Db } from "../../db/connection.js";
import {
  ErrorCode,
  type CurrentUser,
  type SignInInput,
  type SignUpInput,
} from "@roster/shared";
import { AppError } from "../../errors.js";
import { ACCOUNT_ID, ARGON2 } from "../../db/seed.js";
import {
  deleteSession,
  findUserByEmail,
  insertSession,
  insertUser,
  newSessionId,
} from "./repository.js";

/**
 * Verified against this when no user matches, so an unknown email costs the same
 * work as a wrong password. Without it, response time reveals which emails exist.
 */
const DUMMY_HASH = await hash("timing-equaliser", ARGON2);

export interface SignedIn {
  user: CurrentUser;
  sessionId: string;
  expiresAt: Date;
}

const toCurrentUser = (row: {
  id: string;
  account_id: string;
  name: string;
  email: string;
}): CurrentUser => ({
  id: row.id,
  accountId: row.account_id,
  name: row.name,
  email: row.email,
});

export async function signUp(db: Db, input: SignUpInput): Promise<SignedIn> {
  const passwordHash = await hash(input.password, ARGON2);

  // The user and their first session land together. Without the transaction, a
  // failed session insert would leave an account the user was never told exists.
  const sessionId = newSessionId();
  let created;
  try {
    created = await db.transaction().execute(async (trx) => {
      // No "is this email free?" query first: two requests can both pass that check.
      // The unique index on lower(email) is the only thing that can decide.
      const row = await insertUser(trx, {
        accountId: ACCOUNT_ID,
        name: input.name,
        email: input.email,
        passwordHash,
      });
      const expiresAt = await insertSession(trx, sessionId, row.id);
      return { row, expiresAt };
    });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new AppError(
        ErrorCode.EMAIL_TAKEN,
        "That email is already registered.",
        {
          email: "That email is already registered.",
        },
      );
    }
    throw error;
  }

  const { row, expiresAt } = created;
  return { user: toCurrentUser(row), sessionId, expiresAt };
}

export async function signIn(db: Db, input: SignInInput): Promise<SignedIn> {
  const row = await findUserByEmail(db, input.email);
  const ok = await verify(
    row?.password_hash ?? DUMMY_HASH,
    input.password,
    ARGON2,
  );

  if (!row || !ok) {
    // One message for both cases, so the response never says which email exists.
    throw new AppError(
      ErrorCode.UNAUTHENTICATED,
      "Those details do not match an account.",
    );
  }

  const sessionId = newSessionId();
  const expiresAt = await insertSession(db, sessionId, row.id);
  return { user: toCurrentUser(row), sessionId, expiresAt };
}

export async function signOut(
  db: Db,
  sessionId: string | undefined,
): Promise<void> {
  if (sessionId) await deleteSession(db, sessionId);
}
