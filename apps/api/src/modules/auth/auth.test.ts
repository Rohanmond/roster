import { afterAll, beforeEach, describe, expect, it } from "vitest";
import path from "node:path";
import request from "supertest";
import { buildApp } from "../../app.js";
import { migrate } from "../../db/migrate.js";
import { DEMO_USERS, seed } from "../../db/seed.js";
import { resetSchema, testPool } from "../../test-database.js";

const MIGRATIONS = path.join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "migrations",
);
const APP_ORIGIN = "http://localhost:5173";

const pool = testPool();
const app = () => buildApp(pool);

beforeEach(async () => {
  await resetSchema(pool);
  await migrate(pool, MIGRATIONS);
  await seed(pool, 5);
});
afterAll(async () => {
  await pool.end();
});

describe("signing in", () => {
  it("sets a hardened cookie and returns the user", async () => {
    const res = await request(app())
      .post("/api/auth/sign-in")
      .set("Origin", APP_ORIGIN)
      .send({ email: DEMO_USERS[0].email, password: DEMO_USERS[0].password });

    expect(res.status).toBe(200);
    expect(res.body.email).toBe(DEMO_USERS[0].email);
    expect(res.body.password_hash).toBeUndefined();

    const cookie = (res.headers["set-cookie"] as unknown as string[])[0] ?? "";
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).not.toMatch(/Domain=/);
  });

  // Test 12
  it("answers an unknown email and a wrong password identically", async () => {
    const unknown = await request(app())
      .post("/api/auth/sign-in")
      .set("Origin", APP_ORIGIN)
      .send({ email: "nobody@roster.app", password: "whatever-long-enough" });

    const wrong = await request(app())
      .post("/api/auth/sign-in")
      .set("Origin", APP_ORIGIN)
      .send({ email: DEMO_USERS[0].email, password: "definitely-not-it" });

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.message).toBe(wrong.body.message);
    expect(unknown.body.code).toBe("UNAUTHENTICATED");
  });

  it("never stores the session id, only its hash", async () => {
    const res = await request(app())
      .post("/api/auth/sign-in")
      .set("Origin", APP_ORIGIN)
      .send({ email: DEMO_USERS[0].email, password: DEMO_USERS[0].password });

    const setCookie =
      (res.headers["set-cookie"] as unknown as string[])[0] ?? "";
    const sessionId = /roster_session=([^;]+)/.exec(setCookie)?.[1] ?? "";
    expect(sessionId.length).toBeGreaterThan(20);

    const { rows } = await pool.query<{ id_hash: Buffer }>(
      "SELECT id_hash FROM sessions",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id_hash.toString("base64url")).not.toBe(sessionId);
  });
});

describe("signing up", () => {
  it("rejects a duplicate email with 409 on the email field", async () => {
    const res = await request(app())
      .post("/api/auth/sign-up")
      .set("Origin", APP_ORIGIN)
      .send({
        name: "Imposter",
        email: DEMO_USERS[0].email.toUpperCase(),
        password: "a-long-enough-password",
      });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("EMAIL_TAKEN");
    expect(res.body.fieldErrors.email).toBeTruthy();
  });

  it("rejects a short password with 400 and a field message", async () => {
    const res = await request(app())
      .post("/api/auth/sign-up")
      .set("Origin", APP_ORIGIN)
      .send({ name: "New Person", email: "new@roster.app", password: "short" });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(res.body.fieldErrors.password).toBeTruthy();
  });
  it("accepts exactly 10 characters and refuses 9, as the PRD says", async () => {
    const nine = await request(app())
      .post("/api/auth/sign-up")
      .set("Origin", APP_ORIGIN)
      .send({
        name: "New Person",
        email: "nine@roster.app",
        password: "123456789",
      });
    expect(nine.status).toBe(400);
    expect(nine.body.fieldErrors.password).toBe("Use at least 10 characters");

    const ten = await request(app())
      .post("/api/auth/sign-up")
      .set("Origin", APP_ORIGIN)
      .send({
        name: "New Person",
        email: "ten@roster.app",
        password: "1234567890",
      });
    expect(ten.status).toBe(201);
  });
});

describe("the session guard", () => {
  // Test 13
  it("refuses a protected route with no cookie", async () => {
    const res = await request(app()).get("/api/auth/me");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHENTICATED");
    expect(res.body.requestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("allows it with the cookie, and refuses again after signing out", async () => {
    const agent = request.agent(app());
    await agent
      .post("/api/auth/sign-in")
      .set("Origin", APP_ORIGIN)
      .send({ email: DEMO_USERS[1].email, password: DEMO_USERS[1].password });

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(DEMO_USERS[1].email);
    expect(me.body.accountId).toBeTruthy();

    await agent.post("/api/auth/sign-out").set("Origin", APP_ORIGIN);
    const { rows } = await pool.query("SELECT 1 FROM sessions");
    expect(rows).toHaveLength(0);

    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });
});

describe("cross-origin rules", () => {
  it("refuses a write from another origin with 403", async () => {
    const res = await request(app())
      .post("/api/auth/sign-in")
      .set("Origin", "https://evil.example")
      .send({ email: DEMO_USERS[0].email, password: DEMO_USERS[0].password });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("FORBIDDEN_ORIGIN");
    // The `cors` package echoes the configured origin on every response. That is not a
    // leak: the browser compares it with evil.example and blocks the read. The 403 above
    // is the server-side half, and it is the half worth asserting.
  });

  it("refuses a write with no Origin at all", async () => {
    const res = await request(app())
      .post("/api/auth/sign-in")
      .send({ email: DEMO_USERS[0].email, password: DEMO_USERS[0].password });

    expect(res.status).toBe(403);
  });

  it("answers a preflight with 204 before the session check", async () => {
    const res = await request(app())
      .options("/api/contacts/abc")
      .set("Origin", APP_ORIGIN)
      .set("Access-Control-Request-Method", "PATCH")
      .set("Access-Control-Request-Headers", "If-Match");

    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(APP_ORIGIN);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
    expect(res.headers["access-control-allow-headers"]).toMatch(/If-Match/);
  });
});

describe("a body over the size limit", () => {
  it("is refused with 413, not a 500", async () => {
    const res = await request(app())
      .post("/api/auth/sign-in")
      .set("Origin", APP_ORIGIN)
      .send({ email: "a@b.co", password: "x".repeat(200_000) });

    expect(res.status).toBe(413);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(res.body.requestId).toBeTruthy();
  });
});

describe("an unknown route", () => {
  it("answers JSON rather than Express HTML, and 401 while signed out", async () => {
    const res = await request(app()).get("/api/nope");

    // The session guard runs first, so a stranger never learns which routes exist.
    expect(res.status).toBe(401);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body.code).toBe("UNAUTHENTICATED");
  });

  it("answers 404 in the standard shape once signed in", async () => {
    const agent = request.agent(app());
    await agent
      .post("/api/auth/sign-in")
      .set("Origin", APP_ORIGIN)
      .send({ email: DEMO_USERS[0].email, password: DEMO_USERS[0].password });

    const res = await agent.get("/api/nope");

    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body.code).toBe("NOT_FOUND");
    expect(res.body.requestId).toMatch(/^[0-9a-f-]{36}$/);
  });
});
