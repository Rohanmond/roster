import { Router } from "express";
import type { Pool } from "pg";
import { signInSchema, signUpSchema } from "@roster/shared";
import { config } from "../../config.js";
import { SESSION_COOKIE } from "../../middleware/session.js";
import { validate } from "../../middleware/validate.js";
import { signIn, signOut, signUp } from "./service.js";

function cookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.isProduction,
    path: "/",
    expires: expiresAt,
    // No `domain`: the cookie stays host-only to the API.
  };
}

export function authRoutes(pool: Pool): Router {
  const router = Router();

  router.post("/sign-up", async (req, res) => {
    const input = validate(signUpSchema, req.body);
    const { user, sessionId, expiresAt } = await signUp(pool, input);
    res.cookie(SESSION_COOKIE, sessionId, cookieOptions(expiresAt));
    res.status(201).json(user);
  });

  router.post("/sign-in", async (req, res) => {
    const input = validate(signInSchema, req.body);
    const { user, sessionId, expiresAt } = await signIn(pool, input);
    res.cookie(SESSION_COOKIE, sessionId, cookieOptions(expiresAt));
    res.json(user);
  });

  router.post("/sign-out", async (req, res) => {
    await signOut(pool, req.sessionId);
    res.clearCookie(SESSION_COOKIE, { path: "/" });
    res.status(204).end();
  });

  router.get("/me", (req, res) => {
    res.json(req.currentUser);
  });

  return router;
}
