import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { Pool } from "pg";
import { buildApp } from "./app.js";
import { PAGE_CSP } from "./middleware/web-app.js";

const pool = new Pool({
  connectionString:
    process.env["TEST_DATABASE_URL"] ??
    "postgres://roster:roster@localhost:5433/roster_test",
});
afterAll(() => pool.end());

// A stand-in for apps/web/dist: an index page and one hashed asset.
const dist = mkdtempSync(path.join(tmpdir(), "roster-web-"));
mkdirSync(path.join(dist, "assets"));
writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>Roster</title>");
writeFileSync(path.join(dist, "assets", "index-abc123.js"), "console.log(1)");
writeFileSync(path.join(dist, "theme-init.js"), "void 0");

const app = () => buildApp(pool, { webDist: dist });

describe("serving the web app from the API (one origin)", () => {
  it("answers / with index.html and the page CSP", async () => {
    const res = await request(app()).get("/");

    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>Roster</title>");
    expect(res.headers["content-security-policy"]).toBe(PAGE_CSP);
    expect(res.headers["cache-control"]).toBe("no-cache");
  });

  it("answers a deep link with index.html, without a session", async () => {
    const res = await request(app()).get("/contacts/123?tag=VIP");

    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>Roster</title>");
  });

  it("caches hashed assets for a year and revalidates the rest", async () => {
    const hashed = await request(app()).get("/assets/index-abc123.js");
    const plain = await request(app()).get("/theme-init.js");

    expect(hashed.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(plain.headers["cache-control"]).toBe("no-cache");
  });

  it("leaves /api alone: an unknown endpoint is still a JSON error", async () => {
    const res = await request(app()).get("/api/nope");

    expect(res.status).toBe(401);
    expect(res.headers["content-type"]).toMatch(/json/);
    expect(res.headers["content-security-policy"]).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
  });

  it("serves no pages when no web build is given", async () => {
    const res = await request(buildApp(pool)).get("/");

    expect(res.headers["content-type"]).toMatch(/json/);
  });
});
