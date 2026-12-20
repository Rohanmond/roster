import { describe, expect, it } from "vitest";
import request from "supertest";
import express from "express";
import { buildApp } from "./app.js";
import { requestLogger } from "./middleware/request-logger.js";
import { errorHandler } from "./middleware/error-handler.js";
import { Pool } from "pg";

const pool = new Pool({
  connectionString:
    process.env["TEST_DATABASE_URL"] ??
    "postgres://roster:roster@localhost:5433/roster_test",
});

describe("GET /api/healthz", () => {
  it("answers 200 with a status of ok", async () => {
    const response = await request(buildApp(pool)).get("/api/healthz");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("every response", () => {
  it("carries the security headers and a request id", async () => {
    const response = await request(buildApp(pool)).get("/api/healthz");

    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBe("same-origin");
    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("an unhandled error", () => {
  it("becomes a 500 with a code and the request id, and leaks nothing", async () => {
    // Built here rather than with buildApp, because an error handler only
    // catches routes registered before it.
    const app = express();
    app.use(requestLogger);
    app.get("/api/boom", () => {
      throw new Error("secret internal detail");
    });
    app.use(errorHandler);

    const response = await request(app).get("/api/boom");

    expect(response.status).toBe(500);
    expect(response.body.code).toBe("INTERNAL");
    expect(response.body.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.stringify(response.body)).not.toContain(
      "secret internal detail",
    );
  });
});
