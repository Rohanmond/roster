import { sql, type RawBuilder } from "kysely";
import type { ContactListItem, TagRef } from "@roster/shared";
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

  const keyset = order.after
    ? order.sort === "created"
      ? sql`AND (${key}, c.id) ${op} (${order.after.value}::timestamptz, ${order.after.id}::uuid)`
      : sql`AND (${key}, c.id) ${op} (${order.after.value}, ${order.after.id}::uuid)`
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
