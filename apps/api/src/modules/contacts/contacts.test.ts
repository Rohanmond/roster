import { afterAll, beforeEach, describe, expect, it } from "vitest";
import path from "node:path";
import request from "supertest";
import type { ContactListItem, ContactListPage } from "@roster/shared";
import { buildApp } from "../../app.js";
import { migrate } from "../../db/migrate.js";
import { ACCOUNT_ID, DEMO_USERS, seed } from "../../db/seed.js";
import { resetSchema, testPool } from "../../test-database.js";
import { encodeCursor, filterHash } from "./cursor.js";

const MIGRATIONS = path.join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "migrations",
);
const APP_ORIGIN = "http://localhost:5173";
const OTHER_ACCOUNT = "00000000-0000-0000-0000-000000000002";

const pool = testPool();

/** A supertest agent that is signed in as Rohan. */
async function signedIn() {
  const agent = request.agent(buildApp(pool));
  await agent
    .post("/api/auth/sign-in")
    .set("Origin", APP_ORIGIN)
    .send({ email: DEMO_USERS[0].email, password: DEMO_USERS[0].password })
    .expect(200);
  return agent;
}

type Agent = Awaited<ReturnType<typeof signedIn>>;

interface NewContact {
  first: string;
  last?: string | null;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  account?: string;
}

async function insert(...contacts: NewContact[]): Promise<string[]> {
  const ids: string[] = [];
  for (const c of contacts) {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO contacts (account_id, first_name, last_name, email, phone, company)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        c.account ?? ACCOUNT_ID,
        c.first,
        c.last ?? null,
        c.email ?? null,
        c.phone ?? null,
        c.company ?? null,
      ],
    );
    ids.push(rows[0]!.id);
  }
  return ids;
}

/** `count` identical contacts in one statement: same name, same created_at. */
async function insertIdentical(count: number) {
  await pool.query(
    `INSERT INTO contacts (account_id, first_name, last_name)
     SELECT $1, 'Sam', 'Same' FROM generate_series(1, $2)`,
    [ACCOUNT_ID, count],
  );
}

async function tag(contactId: string, tagName: string) {
  await pool.query(
    `INSERT INTO contact_tags (contact_id, tag_id)
     SELECT $1, id FROM tags WHERE account_id = $2 AND name = $3`,
    [contactId, ACCOUNT_ID, tagName],
  );
}

async function list(agent: Agent, query: string): Promise<ContactListPage> {
  const res = await agent.get(`/api/contacts${query}`).expect(200);
  return res.body as ContactListPage;
}

/** Follows nextCursor to the end and returns every id, in order. */
async function pageThrough(agent: Agent, query: string): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const suffix: string = cursor ? `&cursor=${cursor}` : "";
    const page = await list(agent, `${query}${suffix}`);
    ids.push(...page.items.map((item) => item.id));
    cursor = page.nextCursor;
  } while (cursor);
  return ids;
}

const names = (items: ContactListItem[]) => items.map((i) => i.firstName);

beforeEach(async () => {
  await resetSchema(pool);
  await migrate(pool, MIGRATIONS);
  await seed(pool, 0); // users and the four tags, no contacts
});
afterAll(async () => {
  await pool.end();
});

describe("GET /api/contacts", () => {
  // Test 13
  it("refuses a request with no session", async () => {
    const res = await request(buildApp(pool)).get("/api/contacts");
    expect(res.status).toBe(401);
  });

  // R1
  it("lists newest first, with tags and a total", async () => {
    const [older] = await insert({ first: "Older", company: "Acme Inc." });
    await pool.query(
      "UPDATE contacts SET created_at = now() - interval '1 day' WHERE id = $1",
      [older],
    );
    const [newer] = await insert({
      first: "Newer",
      email: "newer@example.com",
      phone: "+1 (415) 555-0100",
    });
    await tag(newer!, "VIP");
    await tag(newer!, "Lead");

    const page = await list(await signedIn(), "");

    expect(names(page.items)).toEqual(["Newer", "Older"]);
    expect(page.items[0]).toMatchObject({
      email: "newer@example.com",
      phone: "+1 (415) 555-0100",
      lastName: null,
      version: 1,
      tags: [{ name: "Lead" }, { name: "VIP" }],
    });
    expect(page.items[1]!.tags).toEqual([]);
    expect(page.nextCursor).toBeNull();
    expect(page.total).toEqual({ value: 2, capped: false });
  });

  it("gzips a page of rows when the client accepts it", async () => {
    await insertIdentical(60);
    const res = await (await signedIn())
      .get("/api/contacts")
      .set("Accept-Encoding", "gzip")
      .expect(200);
    expect(res.headers["content-encoding"]).toBe("gzip");
    expect(res.body.items).toHaveLength(50);
  });

  it("counts all matches through 10,000 and caps only larger totals", async () => {
    const agent = await signedIn();
    await insertIdentical(5_000);
    const page = await list(agent, "");
    expect(page.items).toHaveLength(50);
    expect(page.total).toEqual({ value: 5_000, capped: false });

    await insertIdentical(5_000);
    const exact = await list(agent, "");
    expect(exact.total).toEqual({ value: 10_000, capped: false });

    await insert({ first: "Other" });
    const above = await list(agent, "");
    expect(above.total).toEqual({ value: 10_000, capped: true });
    const filtered = await list(agent, "?q=Sam");
    expect(filtered.total).toEqual({ value: 10_000, capped: false });
  });

  it("never shows another account's contacts", async () => {
    await insert(
      { first: "Mine" },
      { first: "Theirs", account: OTHER_ACCOUNT },
    );
    const page = await list(await signedIn(), "");
    expect(names(page.items)).toEqual(["Mine"]);
    expect(page.total.value).toBe(1);
  });
});

describe("sorting and paging", () => {
  // R4: the order the table reads in, first name then last name
  it("sorts by name A–Z and Z–A, first name first", async () => {
    await insert(
      { first: "Hana", last: "Khan" },
      { first: "Arjun", last: "Kobayashi" },
      { first: "Bob" },
      { first: "Anna", last: "Adams" },
      { first: "arjun", last: "Khan" },
      { first: "Ann", last: "Zulu" },
    );
    const agent = await signedIn();
    const fullNames = async (query: string) =>
      (await list(agent, query)).items.map((item) =>
        [item.firstName, item.lastName].filter(Boolean).join(" "),
      );
    const aToZ = [
      "Ann Zulu",
      "Anna Adams",
      "arjun Khan",
      "Arjun Kobayashi",
      "Bob",
      "Hana Khan",
    ];

    expect(await fullNames("?sort=name")).toEqual(aToZ);
    expect(await fullNames("?sort=name&dir=desc")).toEqual(
      [...aToZ].reverse(),
    );
  });

  it("refuses a page link saved while names sorted by last name, and keeps the created ones", async () => {
    const [id] = (await insert({ first: "Arjun", last: "Khan" })) as [string];
    const agent = await signedIn();
    // Links as the API made them before the name order changed.
    const openOld = (sort: string, dir: string, value: string) => {
      const filters = { pattern: null, tags: [], company: null, sort, dir };
      const cursor = encodeCursor({ value, id }, filterHash(filters));
      return agent.get(`/api/contacts?sort=${sort}&cursor=${cursor}`);
    };

    const byName = await openOld("name", "asc", "khan arjun");
    expect(byName.status).toBe(400);
    expect(byName.body.fieldErrors.cursor).toBe(
      "This page link is out of date. Start from the first page.",
    );
    await openOld("created", "desc", "2026-12-01T00:00:00.000Z").expect(200);
  });

  // Test 3
  it.each([
    ["created", "desc"],
    ["created", "asc"],
    ["name", "asc"],
    ["name", "desc"],
  ])(
    "pages 200 identical rows by %s %s with no gaps or repeats",
    async (sort, dir) => {
      // One statement: every row has the same name and the same created_at, so
      // only the id can break the tie.
      await insertIdentical(200);
      const agent = await signedIn();

      const ids = await pageThrough(agent, `?sort=${sort}&dir=${dir}&limit=30`);

      const { rows } = await pool.query<{ id: string }>(
        "SELECT id FROM contacts",
      );
      expect(ids).toHaveLength(200);
      expect(new Set(ids).size).toBe(200);
      expect(new Set(ids)).toEqual(new Set(rows.map((r) => r.id)));
    },
  );

  it("pages a name search the same way", async () => {
    await insertIdentical(120);
    await insert({ first: "Other", last: "Person" });
    const ids = await pageThrough(
      await signedIn(),
      "?sort=name&q=same&limit=50",
    );
    expect(new Set(ids).size).toBe(120);
  });

  it("refuses a cursor made for different filters", async () => {
    await insertIdentical(60);
    const agent = await signedIn();
    const first = await list(agent, "?sort=name");
    expect(first.nextCursor).toBeTruthy();

    const res = await agent.get(
      `/api/contacts?sort=created&cursor=${first.nextCursor}`,
    );
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.cursor).toBeTruthy();
  });

  it("refuses a cursor that is not one of ours", async () => {
    const res = await (
      await signedIn()
    ).get("/api/contacts?cursor=not-a-cursor");
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.cursor).toBeTruthy();
  });
});

describe("search", () => {
  it("matches any part of the name or email", async () => {
    await insert(
      { first: "Maya", last: "Patel", email: "maya@acme.io" },
      { first: "Liam", last: "Chen", email: "liam@globex.com" },
    );
    const agent = await signedIn();
    expect(names((await list(agent, "?q=ATE")).items)).toEqual(["Maya"]);
    expect(names((await list(agent, "?q=globex")).items)).toEqual(["Liam"]);
  });

  // Test 8
  it("treats _ % and \\ as literal characters", async () => {
    await insert(
      { first: "Under", email: "a_b@x.com" },
      { first: "Plain", email: "axb@x.com" },
      { first: "Pct", last: "50%off" },
      { first: "Pct", last: "50xoff" },
      { first: "Back", last: "a\\b" },
    );
    const agent = await signedIn();

    expect(names((await list(agent, "?q=a_b")).items)).toEqual(["Under"]);
    const pct = await list(agent, `?q=${encodeURIComponent("0%o")}`);
    expect(pct.items.map((i) => i.lastName)).toEqual(["50%off"]);
    expect(
      names((await list(agent, `?q=${encodeURIComponent("a\\b")}`)).items),
    ).toEqual(["Back"]);
  });

  // Test 8
  it("finds a phone number however it is typed", async () => {
    await insert(
      { first: "SF", phone: "+1 (415) 555-0123" },
      { first: "NY", phone: "+1 (212) 555-0123" },
    );
    const agent = await signedIn();
    expect(
      names((await list(agent, `?q=${encodeURIComponent("(415) 555")}`)).items),
    ).toEqual(["SF"]);
    expect(names((await list(agent, "?q=415-555-01")).items)).toEqual(["SF"]);
  });

  it("refuses a search under 2 characters", async () => {
    const res = await (await signedIn()).get("/api/contacts?q=a");
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.q).toBeTruthy();
  });
});

describe("filters", () => {
  // R3: tags are any-of, by name, ignoring letter case
  it("filters by any of several tags, without duplicates", async () => {
    const [vip, lead, both] = await insert(
      { first: "Vip" },
      { first: "Lead" },
      { first: "Both" },
      { first: "None" },
    );
    await tag(vip!, "VIP");
    await tag(lead!, "Lead");
    await tag(both!, "VIP");
    await tag(both!, "Lead");

    const page = await list(await signedIn(), "?tag=vip&tag=LEAD&sort=name");
    expect(names(page.items)).toEqual(["Both", "Lead", "Vip"]);
    expect(page.total.value).toBe(3);
  });

  it("filters by company, exactly, ignoring letter case", async () => {
    await insert(
      { first: "Exact", company: "Acme Inc." },
      { first: "Longer", company: "Acme Incorporated" },
    );
    const page = await list(await signedIn(), "?company=acme%20inc.");
    expect(names(page.items)).toEqual(["Exact"]);
  });

  it("combines search, tag and company", async () => {
    const [hit, wrongCompany] = await insert(
      { first: "Maya", company: "Acme" },
      { first: "Maya", company: "Globex" },
      { first: "Liam", company: "Acme" },
    );
    await tag(hit!, "VIP");
    await tag(wrongCompany!, "VIP");

    const page = await list(await signedIn(), "?q=maya&tag=VIP&company=acme");
    expect(page.items.map((i) => i.id)).toEqual([hit]);
  });

  it("refuses a page size over 100", async () => {
    const res = await (await signedIn()).get("/api/contacts?limit=101");
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.limit).toBeTruthy();
  });
});

describe("GET /api/contacts/companies", () => {
  it("suggests company names that start with the prefix, once each, A–Z", async () => {
    await insert(
      { first: "A", company: "Aperture" },
      { first: "B", company: "APERTURE" },
      { first: "C", company: "Acme Inc." },
      { first: "D", company: "Globex" },
      { first: "E", company: "Apex", account: OTHER_ACCOUNT },
    );
    const res = await (await signedIn())
      .get("/api/contacts/companies?prefix=a")
      .expect(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toBe("Acme Inc.");
    expect(res.body[1]).toMatch(/^aperture$/i);
  });

  it("treats % and _ in the prefix as literal characters", async () => {
    await insert({ first: "A", company: "Acme" });
    const res = await (await signedIn())
      .get("/api/contacts/companies?prefix=%25")
      .expect(200);
    expect(res.body).toEqual([]);
  });
});

describe("the database refuses a version below 1", () => {
  it("rejects both a new row and an edit with version 0", async () => {
    const insert = (version: number) =>
      pool.query(
        `INSERT INTO contacts (account_id, first_name, version) VALUES ($1, 'Vera', $2)`,
        [ACCOUNT_ID, version],
      );
    await expect(insert(0)).rejects.toThrow(/contacts_version_check/);

    await insert(1);
    await expect(
      pool.query("UPDATE contacts SET version = 0 WHERE first_name = 'Vera'"),
    ).rejects.toThrow(/contacts_version_check/);
  });
});
