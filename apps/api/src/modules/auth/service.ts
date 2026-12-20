import { hash, verify } from "@node-rs/argon2";
import type { Pool } from "pg";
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

export async function signUp(
  pool: Pool,
  input: SignUpInput,
): Promise<SignedIn> {
  const passwordHash = await hash(input.password, ARGON2);

  let row;
  try {
    // No "is this email free?" query first: two requests can both pass that check.
    // The unique index on lower(email) is the only thing that can decide.
    row = await insertUser(pool, {
      accountId: ACCOUNT_ID,
      name: input.name,
      email: input.email,
      passwordHash,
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

  const sessionId = newSessionId();
  const expiresAt = await insertSession(pool, sessionId, row.id);
  return { user: toCurrentUser(row), sessionId, expiresAt };
}

export async function signIn(
  pool: Pool,
  input: SignInInput,
): Promise<SignedIn> {
  const row = await findUserByEmail(pool, input.email);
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
  const expiresAt = await insertSession(pool, sessionId, row.id);
  return { user: toCurrentUser(row), sessionId, expiresAt };
}

export async function signOut(
  pool: Pool,
  sessionId: string | undefined,
): Promise<void> {
  if (sessionId) await deleteSession(pool, sessionId);
}
