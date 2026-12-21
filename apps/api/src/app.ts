import express, { type Express } from "express";
import compression from "compression";
import cookieParser from "cookie-parser";
import type { Pool } from "pg";
import { requestLogger } from "./middleware/request-logger.js";
import { createDb } from "./db/connection.js";
import { ErrorCode } from "@roster/shared";
import { AppError } from "./errors.js";
import { authRoutes } from "./modules/auth/routes.js";
import { cors } from "./middleware/cors.js";
import { errorHandler } from "./middleware/error-handler.js";
import { originCheck } from "./middleware/origin.js";
import { securityHeaders } from "./middleware/security-headers.js";
import { webApp } from "./middleware/web-app.js";
import { sessionGuard } from "./middleware/session.js";
import { contactRoutes } from "./modules/contacts/routes.js";
import { tagRoutes } from "./modules/tags/routes.js";

export type AppOptions = {
  /** The built web app to serve beside the API, when both share one origin. */
  webDist?: string;
};

/** The order is the behaviour. See docs/architecture-backend.md. */
export function buildApp(pool: Pool, options: AppOptions = {}): Express {
  const db = createDb(pool);
  const app = express();
  app.disable("x-powered-by");

  app.use(requestLogger); // 1. log, and give the request an id
  if (options.webDist) app.use(webApp(options.webDist)); //    pages, outside /api
  app.use(securityHeaders); // 2. headers, so even a 401 carries them
  app.use(cors); // 3. CORS, and answer OPTIONS here
  app.use(compression()); //    gzip any response over 1 kB, such as a page of rows
  app.use(express.json()); // 4. parse body
  app.use(cookieParser()); //    and cookies
  app.use(originCheck); // 5. refuse a write from another origin
  app.use(sessionGuard(db)); // 6. load the user, or 401

  app.get("/api/healthz", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.use("/api/auth", authRoutes(db));
  app.use("/api/contacts", contactRoutes(db));
  app.use("/api/tags", tagRoutes(db));

  // Unknown routes answer in the same shape as everything else.
  app.use((_req, _res, next) => {
    next(new AppError(ErrorCode.NOT_FOUND, "No such endpoint."));
  });

  app.use(errorHandler); // last, or Express never reaches it
  return app;
}
