import type { RequestHandler } from "express";
import type { Db } from "../db/connection.js";
import { ErrorCode, type CurrentUser } from "@roster/shared";
import { AppError } from "../errors.js";
import { findUserBySessionId } from "../modules/auth/repository.js";

export const SESSION_COOKIE = "roster_session";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      currentUser?: CurrentUser;
      sessionId?: string;
    }
  }
}

/** Routes that work without a session. Everything else needs one. */
const PUBLIC = new Set([
  "/api/healthz",
  "/api/auth/sign-up",
  "/api/auth/sign-in",
  "/api/auth/sign-out",
]);

export function sessionGuard(db: Db): RequestHandler {
  return async (req, _res, next) => {
    const sessionId = req.cookies?.[SESSION_COOKIE] as string | undefined;
    req.sessionId = sessionId;

    if (sessionId) {
      const user = await findUserBySessionId(db, sessionId);
      // The account comes from here and nowhere else. A user id in a body,
      // query or parameter is never read.
      if (user) req.currentUser = user;
    }

    if (PUBLIC.has(req.path)) return next();
    if (!req.currentUser) {
      return next(
        new AppError(ErrorCode.UNAUTHENTICATED, "Sign in to continue."),
      );
    }
    next();
  };
}
