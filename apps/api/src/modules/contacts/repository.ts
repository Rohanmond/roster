import { sql, type RawBuilder } from "kysely";
import type {
  ContactDetail,
  ContactField,
  ContactListItem,
  TagRef,
  UpdateContactInput,
} from "@roster/shared";
import type { Db } from "../../db/connection.js";
import type { CursorKey } from "./cursor.js";

/*
 * The list query needs Postgres features Kysely's builder has no words for (row
 * comparison for keyset paging, MATERIALIZED CTEs), so it uses Kysely's `sql`
 * template. Every `${value}` in it is sent as a parameter. Only `sql.raw` pastes
 * text, and it is used for fixed words chosen in this file, never for anything
 * from a request.
 */

export interface ListFilters {
  accountId: string;
  /** Already escaped by toSearchPattern. */
  pattern?: string;
  /** Lowercased tag names. Any of them matches. */
  tags: string[];
  /** Lowercased. Exact match. */
  company?: string;
}

export interface ListOrder {
  sort: "created" | "name";
  dir: "asc" | "desc";
  after?: CursorKey;
  limit: number;
}

interface ContactRow {
  id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  version: number;
  created_at: Date;
  updated_at: Date;
  sort_name: string;
  tags: TagRef[];
}

/** A contact's tags as a JSON array, sorted by name. `[]` when it has none. */
const TAGS_JSON = sql<TagRef[]>`(
  SELECT coalesce(
           json_agg(json_build_object('id', t.id, 'name', t.name) ORDER BY t.name),
           '[]'::json)
  FROM contact_tags ct JOIN tags t ON t.id = ct.tag_id
  WHERE ct.contact_id = c.id
)`;

const CONTACT_COLUMNS = sql`c.id, c.first_name, c.last_name, c.email, c.phone, c.company,
  c.version, c.created_at, c.updated_at, c.sort_name, ${TAGS_JSON} AS tags`;

/** Snake case in, camel case out. Nothing above this file sees a column name. */
function toItem(row: ContactRow): ContactListItem {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    company: row.company,
    tags: row.tags,
    version: row.version,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

interface FilterSql {
  /** CTEs the filter needs. They go first in the WITH list. */
  ctes: RawBuilder<unknown>[];
  from: RawBuilder<unknown>;
  where: RawBuilder<unknown>;
}

/**
 * The filter part of the list and count queries.
 *
 * The tag filter finds tagged contacts first, in a MATERIALIZED CTE, so it reads
 * `contact_tags_tag_idx`. Written as EXISTS or a plain join, the planner walks the
 * sort index and probes contact_tags once per contact instead (docs/database.md).
 */
function filterSql(filters: ListFilters): FilterSql {
  const ctes: RawBuilder<unknown>[] = [];
  let from = sql`contacts c`;
  const where = [sql`c.account_id = ${filters.accountId}`];

  if (filters.tags.length > 0) {
    ctes.push(sql`tagged AS MATERIALIZED (
      SELECT DISTINCT ct.contact_id
      FROM contact_tags ct JOIN tags t ON t.id = ct.tag_id
      WHERE t.account_id = ${filters.accountId}
        AND lower(t.name) = ANY(${filters.tags}::text[])
    )`);
    from = sql`contacts c JOIN tagged ON tagged.contact_id = c.id`;
  }
  if (filters.pattern) {
    where.push(sql`c.search_text LIKE ${filters.pattern} ESCAPE '\\'`);
  }
  if (filters.company) {
    where.push(sql`lower(c.company) = ${filters.company}`);
  }
  return { ctes, from, where: sql.join(where, sql` AND `) };
}

/**
 * One page of contacts, plus one extra row so the caller knows if there is a next page.
 *
 * Name sort with a search finds matches first, then sorts and limits: the trigram
 * index and the name index cannot both be used at once. Everything else is a plain
 * keyset query that walks its sort index and stops early. Either way the LIMIT
 * applies to ids before tags are fetched.
 */
export async function findContactPage(
  db: Db,
  filters: ListFilters,
  order: ListOrder,
): Promise<{ item: ContactListItem; sortName: string }[]> {
  const { ctes, from, where } = filterSql(filters);

  const key = sql.raw(order.sort === "name" ? "c.sort_name" : "c.created_at");
  const dir = sql.raw(order.dir === "asc" ? "ASC" : "DESC");
  const op = sql.raw(order.dir === "asc" ? ">" : "<");

  // The cursor's value is text. created_at needs a cast; sort_name does not.
  const after = order.after;
  const afterValue =
    after &&
    (order.sort === "created"
      ? sql`${after.value}::timestamptz`
      : sql`${after.value}`);
  const keyset = after
    ? sql`AND (${key}, c.id) ${op} (${afterValue}, ${after.id}::uuid)`
    : sql``;

  const page =
    order.sort === "name" && filters.pattern
      ? sql`matches AS MATERIALIZED (
              SELECT c.id, c.sort_name FROM ${from} WHERE ${where} ${keyset}
            ),
            page AS (
              SELECT c.id FROM matches c
              ORDER BY c.sort_name ${dir}, c.id ${dir} LIMIT ${order.limit}
            )`
      : sql`page AS (
              SELECT c.id FROM ${from} WHERE ${where} ${keyset}
              ORDER BY ${key} ${dir}, c.id ${dir} LIMIT ${order.limit}
            )`;

  const { rows } = await sql<ContactRow>`
    WITH ${sql.join([...ctes, page])}
    SELECT ${CONTACT_COLUMNS}
    FROM page JOIN contacts c USING (id)
    ORDER BY ${key} ${dir}, c.id ${dir}
  `.execute(db);

  return rows.map((row) => ({ sortName: row.sort_name, item: toItem(row) }));
}

/** Counts matches, but stops at `cap`. Counting 1M rows for a "1,000+" label is waste. */
export async function countContacts(
  db: Db,
  filters: ListFilters,
  cap: number,
): Promise<number> {
  const { ctes, from, where } = filterSql(filters);
  const withList = ctes.length > 0 ? sql`WITH ${sql.join(ctes)}` : sql``;
  const { rows } = await sql<{ n: number }>`
    ${withList}
    SELECT count(*)::int AS n
    FROM (SELECT 1 FROM ${from} WHERE ${where} LIMIT ${cap}) capped
  `.execute(db);
  return rows[0]?.n ?? 0;
}

export async function findContactById(
  db: Db,
  accountId: string,
  id: string,
): Promise<ContactDetail | null> {
  const row = await db
    .selectFrom("contacts as c")
    .select([
      "c.id",
      "c.first_name",
      "c.last_name",
      "c.email",
      "c.phone",
      "c.company",
      "c.version",
      "c.created_at",
      "c.updated_at",
      "c.sort_name",
      TAGS_JSON.as("tags"),
    ])
    .where("c.id", "=", id)
    .where("c.account_id", "=", accountId)
    .executeTakeFirst();
  return row ? toItem(row) : null;
}

export async function contactExists(
  db: Db,
  accountId: string,
  id: string,
): Promise<boolean> {
  const row = await db
    .selectFrom("contacts")
    .select("id")
    .where("id", "=", id)
    .where("account_id", "=", accountId)
    .executeTakeFirst();
  return row !== undefined;
}

const COLUMN: Record<ContactField, string> = {
  firstName: "first_name",
  lastName: "last_name",
  email: "email",
  phone: "phone",
  company: "company",
};

export type FieldValues = Record<ContactField, string | null>;

interface UpdatedRow {
  version: number;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
}

/**
 * Writes the given fields, but only if the version still matches and at least one
 * value really changes. The version check is inside the statement, so two saves
 * with the same version cannot both succeed: the second waits for the first's row
 * lock, then finds the version has moved and updates nothing.
 *
 * Returns the values from before the update and the new version, or null when no
 * row was updated. The caller works out why.
 */
export async function updateContactFields(
  db: Db,
  input: {
    accountId: string;
    id: string;
    version: number;
    fields: UpdateContactInput;
  },
): Promise<{ before: FieldValues; version: number } | null> {
  const names = (Object.keys(COLUMN) as ContactField[]).filter(
    (field) => input.fields[field] !== undefined,
  );
  if (names.length === 0) return null;

  // Column names come from COLUMN above, never from the request.
  const sets = names.map(
    (field) => sql`${sql.raw(COLUMN[field])} = ${input.fields[field]}::text`,
  );
  const differs = names.map(
    (field) =>
      sql`c.${sql.raw(COLUMN[field])} IS DISTINCT FROM ${input.fields[field]}::text`,
  );

  // `old` reads and locks the row only if the version matches. The UPDATE then
  // returns the old values beside the new version, for the activity record.
  const { rows } = await sql<UpdatedRow>`
    WITH old AS (
      SELECT id, first_name, last_name, email, phone, company
      FROM contacts
      WHERE id = ${input.id} AND account_id = ${input.accountId}
        AND version = ${input.version}
      FOR UPDATE
    )
    UPDATE contacts c
    SET ${sql.join(sets)}, version = c.version + 1, updated_at = now()
    FROM old
    WHERE c.id = old.id AND (${sql.join(differs, sql` OR `)})
    RETURNING c.version, old.first_name, old.last_name, old.email, old.phone, old.company
  `.execute(db);

  const row = rows[0];
  if (!row) return null;
  return {
    version: row.version,
    before: {
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      phone: row.phone,
      company: row.company,
    },
  };
}

/**
 * Up to `limit` distinct company names in the account that start with
 * `prefix`, ignoring letter case, A–Z. "Acme" and "ACME" count as one name.
 * `pattern` is a LIKE pattern already escaped by `toPrefixPattern`, so the
 * (account_id, lower(company) text_pattern_ops) index serves it.
 */
export async function findCompanyNames(
  db: Db,
  input: { accountId: string; pattern: string; limit: number },
): Promise<string[]> {
  const rows = await db
    .selectFrom("contacts")
    .select((eb) => eb.fn.min("company").as("name"))
    .where("account_id", "=", input.accountId)
    .where("company", "is not", null)
    .where(sql<boolean>`lower(company) LIKE ${input.pattern} ESCAPE '\\'`)
    .groupBy(sql`lower(company)`)
    .orderBy(sql`lower(company)`)
    .limit(input.limit)
    .execute();
  return rows.flatMap((row) => (row.name ? [row.name] : []));
}
