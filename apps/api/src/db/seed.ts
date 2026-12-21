import { hash } from "@node-rs/argon2";
import type { Pool } from "pg";

/** One account for now. The columns are there so a second one is data, not a migration. */
export const ACCOUNT_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Algorithm 2 is Argon2id. It is written as a literal because @node-rs/argon2 exports
 * `Algorithm` as an ambient const enum, which `verbatimModuleSyntax` cannot erase.
 * The seed test asserts the stored hash begins with `$argon2id$`, so this is checked
 * rather than trusted.
 *
 * 64 MiB and t = 3 sit above the OWASP floor of 19 MiB and t = 2: about 80 ms per hash.
 */
export const ARGON2 = {
  algorithm: 2,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
} as const;

export const TAG_NAMES = ["Lead", "Customer", "Prospect", "VIP"] as const;

export const DEMO_USERS = [
  {
    name: "Rohan Mondal",
    email: "rohan@roster.app",
    password: "roster-demo-1",
  },
  {
    name: "Dana Whitfield",
    email: "dana@roster.app",
    password: "roster-demo-2",
  },
] as const;

const FIRST = [
  "Maya",
  "Daniel",
  "Sofia",
  "Liam",
  "Aisha",
  "Noah",
  "Priya",
  "Ethan",
  "Chloé",
  "Kenji",
  "Arjun",
  "Grace",
  "Mateo",
  "Olivia",
  "Hana",
  "Lucas",
  "Ingrid",
  "Omar",
  "Lena",
  "Diego",
];
// Repeated surnames on purpose: identical sort keys are what break paging ties.
const LAST = [
  "Patel",
  "Okafor",
  "Romero",
  "Chen",
  "Khan",
  "Williams",
  "Sharma",
  "Brooks",
  "Martin",
  "Tanaka",
  "Mehta",
  "Lee",
  "Garcia",
  "Smith",
  "Kobayashi",
  "Brown",
  "Nilsson",
  "Haddad",
];
const COMPANIES = [
  "Acme Inc.",
  "Northwind",
  "Globex",
  "Initech",
  "Umbrella Health",
  "Hooli",
  "Stark Industries",
  "Wayne Corp",
  "Soylent",
  "Cyberdyne",
  "Tyrell AI",
  "Oscorp",
  "Pied Piper",
  "Vandelay",
  "Massive Dynamic",
  "Aperture",
];

/** "Chloé" becomes "Chloe": the shared email rule accepts only ASCII before the @. */
function asciiName(name: string): string {
  return name.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

const pick = <T>(list: readonly T[], i: number): T =>
  list[i % list.length] as T;

export interface SeedCounts {
  users: number;
  tags: number;
  contacts: number;
  contactTags: number;
}

/** Fills an empty database. Safe to run twice: existing rows are left alone. */
export async function seed(
  pool: Pool,
  contactCount = 5000,
): Promise<SeedCounts> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const user of DEMO_USERS) {
      const passwordHash = await hash(user.password, ARGON2);
      await client.query(
        `INSERT INTO users (account_id, name, email, password_hash)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (lower(email)) DO NOTHING`,
        [ACCOUNT_ID, user.name, user.email, passwordHash],
      );
    }

    await client.query(
      `INSERT INTO tags (account_id, name)
       SELECT $1, unnest($2::text[])
       ON CONFLICT (account_id, lower(name)) DO NOTHING`,
      [ACCOUNT_ID, [...TAG_NAMES]],
    );

    const { rows: existing } = await client.query<{ count: string }>(
      "SELECT count(*) FROM contacts WHERE account_id = $1",
      [ACCOUNT_ID],
    );
    const missing = contactCount - Number(existing[0]?.count ?? 0);

    if (missing > 0) {
      const values: unknown[] = [];
      const tuples: string[] = [];
      for (let i = 0; i < missing; i += 1) {
        const first = pick(FIRST, i * 7 + 3);
        const last = pick(LAST, i * 11 + 5);
        // Every 17th contact has no email, every 23rd no phone. Those rows break
        // unique indexes and sorting if the code assumes the fields are always there.
        const email =
          i % 17 === 0
            ? null
            : `${asciiName(first)}.${asciiName(last)}${i}`.toLowerCase() +
              "@example.com";
        const phone =
          i % 23 === 0
            ? null
            : `+1 (415) 555-${String(i % 10000).padStart(4, "0")}`;
        const base = values.length;
        tuples.push(
          `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`,
        );
        values.push(
          ACCOUNT_ID,
          first,
          last,
          email,
          phone,
          pick(COMPANIES, i * 3 + 1),
          new Date(Date.now() - i * 60_000),
        );
      }
      // One statement per 500 rows: 5,000 single inserts is slow, and one
      // 5,000-row statement runs into the parameter limit.
      const perChunk = 500;
      for (let start = 0; start < tuples.length; start += perChunk) {
        const slice = tuples.slice(start, start + perChunk);
        const flat = values.slice(start * 7, (start + slice.length) * 7);
        const renumbered = slice
          .map((_, row) => {
            const b = row * 7;
            return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7})`;
          })
          .join(", ");
        await client.query(
          `INSERT INTO contacts
             (account_id, first_name, last_name, email, phone, company, created_at)
           VALUES ${renumbered}
           ON CONFLICT DO NOTHING`,
          flat,
        );
      }
    }

    // Give roughly two thirds of contacts a tag, deterministically.
    await client.query(
      `INSERT INTO contact_tags (contact_id, tag_id)
       SELECT c.id, t.id
       FROM (SELECT id, row_number() OVER (ORDER BY created_at DESC, id DESC) AS n
             FROM contacts WHERE account_id = $1) c
       JOIN (SELECT id, row_number() OVER (ORDER BY name) AS n
             FROM tags WHERE account_id = $1) t ON t.n = (c.n % 4) + 1
       WHERE c.n % 3 <> 0
       ON CONFLICT DO NOTHING`,
      [ACCOUNT_ID],
    );

    const counts = await client.query<SeedCounts>(
      `SELECT (SELECT count(*)::int FROM users        WHERE account_id = $1) AS users,
              (SELECT count(*)::int FROM tags         WHERE account_id = $1) AS tags,
              (SELECT count(*)::int FROM contacts     WHERE account_id = $1) AS contacts,
              (SELECT count(*)::int FROM contact_tags) AS "contactTags"`,
      [ACCOUNT_ID],
    );

    await client.query("COMMIT");
    return counts.rows[0] as SeedCounts;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
