import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type {
  ActivityPage,
  BulkAssignResult,
  WorkspaceTag,
} from "@roster/shared";
import {
  APP_ORIGIN,
  OTHER_ACCOUNT,
  activityCount,
  insertContact,
  resetDatabase,
  signIn,
  tagId,
  testPool,
} from "../../test-helpers.js";

const pool = testPool();

beforeEach(() => resetDatabase(pool));
afterAll(() => pool.end());

async function versionOf(id: string) {
  const { rows } = await pool.query<{ version: number; updated_at: Date }>(
    "SELECT version, updated_at FROM contacts WHERE id = $1",
    [id],
  );
  return rows[0]!;
}

describe("GET /api/tags", () => {
  it("lists every tag by name, and marks the ones on no contact as unused", async () => {
    const maya = await insertContact(pool, { first: "Maya" });
    const dana = await insertContact(pool, { first: "Dana" });
    const agent = await signIn(pool);
    const list = async () =>
      (await agent.get("/api/tags").expect(200)).body as WorkspaceTag[];
    const names = async (unused: boolean) =>
      (await list()).filter((t) => t.unused === unused).map((t) => t.name);
    const add = (id: string, name: string) =>
      agent
        .post(`/api/contacts/${id}/tags`)
        .set("Origin", APP_ORIGIN)
        .send({ name })
        .expect(200);
    const remove = async (id: string, name: string) =>
      agent
        .delete(`/api/contacts/${id}/tags/${await tagId(pool, name)}`)
        .set("Origin", APP_ORIGIN)
        .expect(204);

    // The seed's four tags exist, but no contact has one.
    expect(await names(false)).toEqual([]);

    await add(maya, "VIP");
    await add(dana, "VIP");
    await add(maya, "partner");
    expect(await names(false)).toEqual(["partner", "VIP"]);

    await remove(maya, "partner");
    await remove(maya, "VIP");
    expect(await names(false)).toEqual(["VIP"]); // Dana still has it
    expect(await names(true)).toEqual([
      "Customer",
      "Lead",
      "partner",
      "Prospect",
    ]);

    await add(maya, "partner"); // the same tag comes back
    expect(await names(false)).toEqual(["partner", "VIP"]);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM tags");
    expect(rows[0].n).toBe(5);
  });
});

describe("adding and removing a tag", () => {
  it("adds an existing tag by id, once, without touching the version", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const vip = await tagId(pool, "VIP");
    const before = await versionOf(id);
    const agent = await signIn(pool);

    const add = () =>
      agent
        .post(`/api/contacts/${id}/tags`)
        .set("Origin", APP_ORIGIN)
        .send({ tagId: vip });
    const res = await add();
    await add(); // a second add changes nothing

    expect(res.status).toBe(200);
    expect(res.body.tags).toEqual([{ id: vip, name: "VIP" }]);
    expect(await activityCount(pool, id)).toBe(1);
    expect(await versionOf(id)).toEqual(before);
  });

  it("creates a tag by name, reusing one that differs only in letter case", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);
    const add = (name: string) =>
      agent
        .post(`/api/contacts/${id}/tags`)
        .set("Origin", APP_ORIGIN)
        .send({ name });

    expect((await add("Partner")).body.tags).toEqual([
      { id: expect.any(String), name: "Partner" },
    ]);
    expect(
      (await add("vip")).body.tags.map((t: { name: string }) => t.name),
    ).toEqual(["Partner", "VIP"]);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM tags");
    expect(rows[0].n).toBe(5);
  });

  it("limits a new tag name to 25 characters", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);
    const add = (name: string) =>
      agent
        .post(`/api/contacts/${id}/tags`)
        .set("Origin", APP_ORIGIN)
        .send({ name });

    const over = await add("x".repeat(26));
    expect(over.status).toBe(400);
    expect(over.body.fieldErrors.name).toBe("Use at most 25 characters");
    expect((await add("x".repeat(25))).status).toBe(200);
  });

  it("removes a tag and records it, and removing it again is a quiet no-op", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const vip = await tagId(pool, "VIP");
    const agent = await signIn(pool);
    await agent
      .post(`/api/contacts/${id}/tags`)
      .set("Origin", APP_ORIGIN)
      .send({ tagId: vip });

    const remove = () =>
      agent.delete(`/api/contacts/${id}/tags/${vip}`).set("Origin", APP_ORIGIN);
    expect((await remove()).status).toBe(204);
    expect((await remove()).status).toBe(204);

    const activity = (await agent.get(`/api/contacts/${id}/activity`))
      .body as ActivityPage;
    expect(activity.items.map((i) => i.type)).toEqual([
      "TAG_REMOVED",
      "TAG_ADDED",
    ]);
    expect(activity.items[0]!.payload).toEqual({ tagId: vip, tagName: "VIP" });
  });

  it("refuses a body with both or neither of tagId and name", async () => {
    const id = await insertContact(pool, { first: "Maya" });
    const agent = await signIn(pool);
    for (const body of [{}, { tagId: await tagId(pool, "VIP"), name: "VIP" }]) {
      const res = await agent
        .post(`/api/contacts/${id}/tags`)
        .set("Origin", APP_ORIGIN)
        .send(body);
      expect(res.status).toBe(400);
    }
  });

  it("answers 404 for another account's contact", async () => {
    const theirs = await insertContact(pool, {
      first: "Theirs",
      account: OTHER_ACCOUNT,
    });
    const res = await (await signIn(pool))
      .post(`/api/contacts/${theirs}/tags`)
      .set("Origin", APP_ORIGIN)
      .send({ name: "VIP" });
    expect(res.status).toBe(404);
  });
});

describe("POST /api/tags/bulk-assign", () => {
  // Test 6
  it("adds N, then 0, with one activity record per contact and no version change", async () => {
    const ids = await Promise.all(
      ["A", "B", "C"].map((first) => insertContact(pool, { first })),
    );
    const theirs = await insertContact(pool, {
      first: "Theirs",
      account: OTHER_ACCOUNT,
    });
    const missing = "6f1c2a4e-8b3d-4c5e-9f00-112233445566";
    const agent = await signIn(pool);
    const before = await versionOf(ids[0]!);

    const assign = () =>
      agent
        .post("/api/tags/bulk-assign")
        .set("Origin", APP_ORIGIN)
        .send({ name: "VIP", contactIds: [...ids, ids[0], theirs, missing] });

    const first = await assign();
    expect(first.status).toBe(200);
    expect(first.body as BulkAssignResult).toEqual({
      applied: 3,
      alreadyTagged: 0,
      notFound: 2,
    });

    const second = await assign();
    expect(second.body as BulkAssignResult).toEqual({
      applied: 0,
      alreadyTagged: 3,
      notFound: 2,
    });

    expect(await activityCount(pool)).toBe(3);
    expect(await versionOf(ids[0]!)).toEqual(before);
  });

  it("refuses more than 500 contacts", async () => {
    const contactIds = Array.from({ length: 501 }, () => crypto.randomUUID());
    const res = await (await signIn(pool))
      .post("/api/tags/bulk-assign")
      .set("Origin", APP_ORIGIN)
      .send({ name: "VIP", contactIds });
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.contactIds).toBeTruthy();
  });
});
