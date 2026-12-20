import express from "express";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { errorHandler } from "./middleware/error-handler.js";
import { logOptions } from "./middleware/request-logger.js";
import {
  APP_ORIGIN,
  insertContact,
  resetDatabase,
  signIn,
  testPool,
} from "./test-helpers.js";

/**
 * Findings from the developer's review of the API, each reproduced here first.
 * Grouped in one file so the review and its evidence read together.
 */

const pool = testPool();
beforeEach(() => resetDatabase(pool));
afterAll(() => pool.end());

describe("the request log keeps secrets and search terms out", () => {
  /** A tiny app with the real logger options, writing to an array. */
  function loggedApp() {
    const lines: string[] = [];
    const app = express();
    app.use(
      pinoHttp(
        { ...logOptions, enabled: true },
        { write: (line: string) => lines.push(line) },
      ),
    );
    app.use(express.json());
    app.get("/sign-in", (_req, res) => {
      res.cookie("roster_session", "OUTGOING-SESSION-ID").json({});
    });
    app.post("/echo", (req, res) => res.json(req.body));
    app.use(errorHandler);
    return { app, lines };
  }

  it("redacts the incoming cookie and the outgoing Set-Cookie", async () => {
    const { app, lines } = loggedApp();
    await request(app)
      .get("/sign-in")
      .set("Cookie", "roster_session=INCOMING-SESSION-ID");
    const log = lines.join("\n");
    expect(log).not.toContain("INCOMING-SESSION-ID");
    expect(log).not.toContain("OUTGOING-SESSION-ID");
  });

  it("logs the path but not the query string", async () => {
    const { app, lines } = loggedApp();
    await request(app).get("/sign-in?q=maya.patel@secret.example");
    const log = lines.join("\n");
    expect(log).toContain("/sign-in");
    expect(log).not.toContain("maya.patel@secret.example");
  });

  it("answers malformed JSON with 400 and never logs the raw body", async () => {
    const { app, lines } = loggedApp();
    const res = await request(app)
      .post("/echo")
      .set("Content-Type", "application/json")
      .send('{"email":"a@b.co","password":"PLAINTEXT-PASSWORD"');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(lines.join("\n")).not.toContain("PLAINTEXT-PASSWORD");
  });
});

describe("contact reads are never served from a stale cache", () => {
  it("sends no-store, and ignores If-None-Match, so a tag change always shows", async () => {
    const agent = await signIn(pool);
    const id = await insertContact(pool, { first: "Maya" });
    const first = await agent.get(`/api/contacts/${id}`).expect(200);
    expect(first.headers["cache-control"]).toBe("no-store");

    await agent
      .post(`/api/contacts/${id}/tags`)
      .set("Origin", APP_ORIGIN)
      .send({ name: "VIP" })
      .expect(200);

    // Tags never bump the version, so the ETag is unchanged. A 304 here would
    // tell the browser to reuse the body without VIP.
    const again = await agent
      .get(`/api/contacts/${id}`)
      .set("If-None-Match", first.headers["etag"]!);
    expect(again.status).toBe(200);
    expect(again.body.tags.map((t: { name: string }) => t.name)).toEqual([
      "VIP",
    ]);
  });
});

describe("If-Match must be exactly one strong version", () => {
  async function saveWith(ifMatch: string) {
    const agent = await signIn(pool);
    const id = await insertContact(pool, { first: "Maya" });
    return agent
      .patch(`/api/contacts/${id}`)
      .set("Origin", APP_ORIGIN)
      .set("If-Match", ifMatch)
      .send({ company: "Acme" });
  }

  it.each([
    ['W/"1"', "weak tag"],
    ['"1', "unclosed quote"],
    ["1", "no quotes"],
    ['"99999999999"', "outside Postgres integer range"],
  ])("refuses %s (%s) with 428 and changes nothing", async (header) => {
    const res = await saveWith(header);
    expect(res.status).toBe(428);
    expect(res.body.code).toBe("VERSION_REQUIRED");
  });

  it('still accepts "1"', async () => {
    expect((await saveWith('"1"')).status).toBe(200);
  });
});

describe("cursors", () => {
  it("refuses an activity cursor outside the bigint range with 400, not 500", async () => {
    const agent = await signIn(pool);
    const id = await insertContact(pool, { first: "Maya" });
    const res = await agent.get(
      `/api/contacts/${id}/activity?cursor=99999999999999999999`,
    );
    expect(res.status).toBe(400);
  });

  it("pages past a contact whose name is long and non-Latin", async () => {
    const agent = await signIn(pool);
    const long = "漢".repeat(100); // 100 characters, 300 bytes each name
    await insertContact(pool, { first: long, last: long });
    await insertContact(pool, { first: long, last: `${long.slice(1)}字` });

    const first = await agent
      .get("/api/contacts?sort=name&limit=1")
      .expect(200);
    expect(first.body.nextCursor).toBeTruthy();
    const second = await agent
      .get("/api/contacts")
      .query({ sort: "name", limit: 1, cursor: first.body.nextCursor });
    expect(second.status).toBe(200);
    expect(second.body.items).toHaveLength(1);
  });
});

describe("bulk tagging", () => {
  it("counts the same id in two letter cases once", async () => {
    const agent = await signIn(pool);
    const id = await insertContact(pool, { first: "Maya" });
    const res = await agent
      .post("/api/tags/bulk-assign")
      .set("Origin", APP_ORIGIN)
      .send({ name: "VIP", contactIds: [id, id.toUpperCase()] })
      .expect(200);
    expect(res.body).toEqual({ applied: 1, alreadyTagged: 0, notFound: 0 });
  });

  it("creates no tag when no contact matches", async () => {
    const agent = await signIn(pool);
    await agent
      .post("/api/tags/bulk-assign")
      .set("Origin", APP_ORIGIN)
      .send({
        name: "Ghost",
        contactIds: ["00000000-0000-4000-8000-000000000099"],
      })
      .expect(200);
    const { rows } = await pool.query(
      "SELECT 1 FROM tags WHERE name = 'Ghost'",
    );
    expect(rows).toHaveLength(0);
  });
});
