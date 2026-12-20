import type { Pool, PoolClient } from "pg";
import type { ContactListItem, TagRef } from "@roster/shared";
import type { CursorKey } from "./cursor.js";

type Db = Pool | PoolClient;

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

interface FilterSql {
  /** CTEs the filter needs. They go first in the WITH list. */
  ctes: string[];
  from: string;
  where: string;
}

/**
 * Builds the filter part of the query. Every value is a parameter; nothing typed
 * is pasted into SQL. `$1` is always the account.
 *
 * The tag filter finds tagged contacts first, in a MATERIALIZED CTE, so it reads
 * `contact_tags_tag_idx`. Written as EXISTS or a plain join, the planner walks the
 * sort index and probes contact_tags once per contact instead (docs/database.md).
 */
function filterSql(filters: ListFilters, params: unknown[]): FilterSql {
  params.push(filters.accountId);
  const ctes: string[] = [];
  let from = "contacts c";
  const where = ["c.account_id = $1"];

  if (filters.tags.length > 0) {
    params.push(filters.tags);
    ctes.push(
      `tagged AS MATERIALIZED (
         SELECT DISTINCT ct.contact_id
         FROM contact_tags ct JOIN tags t ON t.id = ct.tag_id
         WHERE t.account_id = $1 AND lower(t.name) = ANY($${params.length}::text[])
       )`,
    );
    from = "contacts c JOIN tagged ON tagged.contact_id = c.id";
  }
  if (filters.pattern) {
    params.push(filters.pattern);
    where.push(`c.search_text LIKE $${params.length} ESCAPE '\\'`);
  }
  if (filters.company) {
    params.push(filters.company);
    where.push(`lower(c.company) = $${params.length}`);
  }
  return { ctes, from, where: where.join(" AND ") };
}

/**
 * One page of contacts, plus one extra row so the caller knows if there is a next page.
 *
 * Name sort with a search finds matches first, then sorts and limits: the trigram
 * index and the name index cannot both be used at once. Everything else is a plain
 * keyset query that walks its sort index and stops early. Either way the LIMIT
 * applies to ids before tags are joined.
 */
export async function findContactPage(
  db: Db,
  filters: ListFilters,
  order: ListOrder,
): Promise<{ item: ContactListItem; sortName: string }[]> {
  const params: unknown[] = [];
  const { ctes, from, where } = filterSql(filters, params);

  const key = order.sort === "name" ? "c.sort_name" : "c.created_at";
  const dir = order.dir === "asc" ? "ASC" : "DESC";
  const op = order.dir === "asc" ? ">" : "<";

  let keyset = "";
  if (order.after) {
    params.push(order.after.value, order.after.id);
    const cast = order.sort === "created" ? "::timestamptz" : "";
    keyset = `AND (${key}, c.id) ${op} ($${params.length - 1}${cast}, $${params.length}::uuid)`;
  }

  params.push(order.limit);
  const limit = `$${params.length}`;

  const page =
    order.sort === "name" && filters.pattern
      ? `matches AS MATERIALIZED (
           SELECT c.id, c.sort_name FROM ${from} WHERE ${where} ${keyset}
         ),
         page AS (
           SELECT c.id FROM matches c ORDER BY c.sort_name ${dir}, c.id ${dir} LIMIT ${limit}
         )`
      : `page AS (
           SELECT c.id FROM ${from} WHERE ${where} ${keyset}
           ORDER BY ${key} ${dir}, c.id ${dir} LIMIT ${limit}
         )`;

  const { rows } = await db.query<ContactRow>(
    `WITH ${[...ctes, page].join(",\n")}
     SELECT c.id, c.first_name, c.last_name, c.email, c.phone, c.company,
            c.version, c.created_at, c.updated_at, c.sort_name, tg.tags
     FROM page JOIN contacts c USING (id)
     LEFT JOIN LATERAL (
       SELECT coalesce(
                json_agg(json_build_object('id', t.id, 'name', t.name) ORDER BY t.name),
                '[]'::json) AS tags
       FROM contact_tags ct JOIN tags t ON t.id = ct.tag_id
       WHERE ct.contact_id = c.id
     ) tg ON true
     ORDER BY ${key} ${dir}, c.id ${dir}`,
    params,
  );

  return rows.map((row) => ({
    sortName: row.sort_name,
    item: {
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
    },
  }));
}

/** Counts matches, but stops at `cap`. Counting 1M rows for a "1,000+" label is waste. */
export async function countContacts(
  db: Db,
  filters: ListFilters,
  cap: number,
): Promise<number> {
  const params: unknown[] = [];
  const { ctes, from, where } = filterSql(filters, params);
  params.push(cap);
  const withList = ctes.length > 0 ? `WITH ${ctes.join(",\n")}` : "";
  const { rows } = await db.query<{ n: number }>(
    `${withList}
     SELECT count(*)::int AS n
     FROM (SELECT 1 FROM ${from} WHERE ${where} LIMIT $${params.length}) capped`,
    params,
  );
  return rows[0]?.n ?? 0;
}
