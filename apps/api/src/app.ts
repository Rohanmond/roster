import express, { type Express } from "express";
import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";
import { errorHandler } from "./plugins/error-handler.js";
import { securityHeaders } from "./plugins/security-headers.js";

/** Gives every request an id, echoes it to the client, and keeps secrets out of the log. */
export const requestLogger = pinoHttp({
  genReqId: (_req, res) => {
    const id = randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  redact: [
    "req.headers.cookie",
    "req.headers.authorization",
    "req.body.password",
  ],
  enabled: process.env["NODE_ENV"] !== "test",
});

export function buildApp(): Express {
  const app = express();

  app.use(requestLogger);
  app.use(securityHeaders);

  app.get("/api/healthz", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(errorHandler);
  return app;
}
