import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type ActivityPage, versionConflictSchema } from "@roster/shared";
import {
  APP_ORIGIN,
  OTHER_ACCOUNT,
  activityCount,
  insertContact,
  resetDatabase,
  signIn,
  testPool,
  type Agent,
} from "../../test-helpers.js";

const pool = testPool();

beforeEach(() => resetDatabase(pool));
afterAll(() => pool.end());

/** A PATCH with the Origin and If-Match every save needs. */
function save(agent: Agent, id: string, version: number | null, body: object) {
  const req = agent.patch(`/api/contacts/${id}`).set("Origin", APP_ORIGIN);
  if (version !== null) req.set("If-Match", `"${version}"`);
  return req.send(body);
}

describe("GET /api/contacts/:id", () => {
  it("returns the contact with its version as an ETag", async () => {
    const id = await insertContact(pool, { first: "Maya", company: "Acme" });
    const res = await (await signIn(pool)).get(`/api/contacts/${id}`);

    expect(res.status).toBe(200);
    expect(res.headers["etag"]).toBe('"1"');
    expect(res.body).toMatchObject({
      id,
      firstName: "Maya",
      company: "Acme",
      version: 1,
      tags: [],
    });
  });

  it("answers 404 for an unknown id, a malformed id and another account's contact", async () => {
    const theirs = await insertContact(pool, {
      first: "Theirs",
      account: OTHER_ACCOUNT,
    });
    const agent = await signIn(pool);

    for (const id of [
      "6f1c2a4e-8b3d-4c5e-9f00-112233445566",
      "not-a-uuid",
      theirs,
    ]) {
      const res = await agent.get(`/api/contacts/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("NOT_FOUND");
    }
  });
});

describe("PATCH /api/contacts/:id", () => {
  it("saves the changed fields, bumps the version and records who did it", async () => {
    const id = await insertContact(pool, { first: "Maya", company: "Acme" });
    const agent = await signIn(pool);

    const res = await save(agent, id, 1, {
      company: "  Acme Corp  ",
      phone: "",
    });

    expect(res.status).toBe(200);
    expect(res.headers["etag"]).toBe('"2"');
    expect(res.body).toMatchObject({
      company: "Acme Corp",
      phone: null,
      version: 2,
    });

    const activity = (await agent.get(`/api/contacts/${id}/activity`))
      .body as ActivityPage;
    expect(activity.items).toHaveLength(1);
    expect(activity.items[0]).toMatchObject({
      type: "CONTACT_UPDATED",
      contactVersion: 2,
      actor: { name: "Rohan Mondal" },
      // phone was already null, so only company really changed
      payload: { changes: { company: { from: "Acme", to: "Acme Corp" } } },
    });
  });

  // Test 1
  it("lets only one of two saves with the same version win", async () => {
    const id = await insertContact(pool, { first: "Maya", company: "Acme" });
    const rohan = await signIn(pool, 0);
    const dana = await signIn(pool, 1);

    const first = await save(dana, id, 1, { company: "Globex" });
    const second = await save(rohan, id, 1, {
      company: "Initech",
      phone: "4155550100",
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(412);

    const body = versionConflictSchema.parse(second.body);
    expect(body.code).toBe("VERSION_CONFLICT");
    expect(body.current).toMatchObject({
      company: "Globex",
      phone: null,
      version: 2,
    });
    expect(body.changes).toEqual([
      {
        field: "company",
        from: "Acme",
        to: "Globex",
        actor: { id: expect.any(String), name: "Dana Whitfield" },
        at: expect.any(String),
      },
    ]);

    const { rows } = await pool.query(
      "SELECT company, phone, version FROM contacts",
    );
    expect(rows[0]).toEqual({ company: "Globex", phone: null, version: 2 });
  });

  it("keeps the version check atomic when both saves run at once", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const rohan = await signIn(pool, 0);
    const dana = await signIn(pool, 1);

    const results = await Promise.all([
      save(rohan, id, 1, { company: "A" }),
      save(dana, id, 1, { company: "B" }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 412]);
    expect(await activityCount(pool, id)).toBe(1);
  });

  // Test 2
  it("rejects an email another contact uses, in any letter case, on the email field", async () => {
    await insertContact(pool, { first: "Owner", email: "a@x.com" });
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);

    const res = await save(agent, id, 1, { email: "A@X.com" });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("EMAIL_TAKEN");
    expect(res.body.fieldErrors.email).toBeTruthy();
  });

  // Test 2
  it("rejects a phone without 7 to 15 digits, and accepts any layout of one", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);

    for (const phone of ["12", "1234567890123456", "call me"]) {
      const res = await save(agent, id, 1, { phone });
      expect(res.status).toBe(400);
      expect(res.body.fieldErrors.phone).toBe("Enter 7 to 15 digits");
    }
    const ok = await save(agent, id, 1, { phone: "+1 (415) 555-0142" });
    expect(ok.status).toBe(200);
    expect(ok.body.phone).toBe("+1 (415) 555-0142");
  });

  it("rejects a blank or cleared company", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);

    for (const company of ["", "   ", null]) {
      const res = await save(agent, id, 1, { company });
      expect(res.status).toBe(400);
      expect(res.body.fieldErrors.company).toBeTruthy();
    }
  });

  it.each([
    ["firstName", 50],
    ["lastName", 50],
    ["company", 100],
  ] as const)("limits %s to %i characters", async (field, max) => {
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);

    const over = await save(agent, id, 1, { [field]: "x".repeat(max + 1) });
    expect(over.status).toBe(400);
    expect(over.body.fieldErrors[field]).toBe(`Use at most ${max} characters`);

    const exact = await save(agent, id, 1, { [field]: "x".repeat(max) });
    expect(exact.status).toBe(200);
  });

  it("still saves another field on a contact whose company is over the limit", async () => {
    const company = "x".repeat(150); // saved before the limit was lowered
    const id = await insertContact(pool, { first: "Maya", company });
    const res = await save(await signIn(pool), id, 1, { firstName: "May" });
    expect(res.status).toBe(200);
    expect(res.body.company).toBe(company);
  });

  it("allows several contacts with no email", async () => {
    await insertContact(pool, { first: "One", email: "one@x.com" });
    await insertContact(pool, { first: "Two" });
    const id = (
      await pool.query<{ id: string }>(
        "SELECT id FROM contacts WHERE first_name = 'One'",
      )
    ).rows[0]!.id;

    const res = await save(await signIn(pool), id, 1, { email: "" });
    expect(res.status).toBe(200);
    expect(res.body.email).toBeNull();
  });

  // Test 7
  it("writes no activity when the save fails", async () => {
    await insertContact(pool, { first: "Owner", email: "a@x.com" });
    const id = await insertContact(pool, { first: "Maya", company: "Acme" });

    const res = await save(await signIn(pool), id, 1, {
      company: "New",
      email: "a@x.com",
    });

    expect(res.status).toBe(409);
    expect(await activityCount(pool)).toBe(0);
    const { rows } = await pool.query(
      "SELECT company, version FROM contacts WHERE id = $1",
      [id],
    );
    expect(rows[0]).toEqual({ company: "Acme", version: 1 });
  });

  // Test 7
  it("writes nothing when nothing changed, and the version stays", async () => {
    const id = await insertContact(pool, { first: "Maya", company: "Acme" });

    const res = await save(await signIn(pool), id, 1, {
      firstName: " Maya ",
      company: "Acme",
    });

    expect(res.status).toBe(200);
    expect(res.body.version).toBe(1);
    expect(await activityCount(pool)).toBe(0);
  });

  it("answers 428 without If-Match", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const res = await save(await signIn(pool), id, null, { company: "X" });
    expect(res.status).toBe(428);
    expect(res.body.code).toBe("VERSION_REQUIRED");
  });

  it.each([
    [{ firstName: "" }, "firstName"],
    [{ email: "not-an-email" }, "email"],
    [{ version: 5 }, "_"],
  ])("rejects %o with a field error", async (body, field) => {
    const id = await insertContact(pool, { first: "Maya" });
    const res = await save(await signIn(pool), id, 1, body);
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors[field]).toBeTruthy();
  });

  it("answers 404 for another account's contact", async () => {
    const theirs = await insertContact(pool, {
      first: "Theirs",
      account: OTHER_ACCOUNT,
    });
    const res = await save(await signIn(pool), theirs, 1, { company: "X" });
    expect(res.status).toBe(404);
  });
});

describe("GET /api/contacts/:id/activity", () => {
  it("lists newest first and pages with a cursor", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);
    for (let v = 1; v <= 7; v += 1) {
      expect((await save(agent, id, v, { company: `Co ${v}` })).status).toBe(
        200,
      );
    }

    const first = (await agent.get(`/api/contacts/${id}/activity`))
      .body as ActivityPage;
    expect(first.items).toHaveLength(5);
    expect(first.items[0]!.contactVersion).toBe(8);
    expect(first.nextCursor).toBeTruthy();

    const second = (
      await agent.get(`/api/contacts/${id}/activity?cursor=${first.nextCursor}`)
    ).body as ActivityPage;
    expect(second.items.map((i) => i.contactVersion)).toEqual([3, 2]);
    expect(second.nextCursor).toBeNull();
  });
});
