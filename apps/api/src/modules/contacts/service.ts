import type { Db } from "../../db/connection.js";
import type { ContactListPage, ListContactsQuery } from "@roster/shared";
import { decodeCursor, encodeCursor, filterHash } from "./cursor.js";
import {
  countContacts,
  findContactPage,
  type ListFilters,
} from "./repository.js";
import { toSearchPattern } from "./search.js";

/** Above this the UI shows "1,000+". We count one more to know the cap was reached. */
const COUNT_CAP = 1000;

export async function listContacts(
  db: Db,
  accountId: string,
  query: ListContactsQuery,
): Promise<ContactListPage> {
  const filters: ListFilters = {
    accountId,
    pattern: query.q ? toSearchPattern(query.q) : undefined,
    // Sorted and deduplicated, so ?tag=VIP&tag=Lead and ?tag=lead&tag=vip are the
    // same filter and accept the same cursor.
    tags: [...new Set(query.tag.map((tag) => tag.toLowerCase()))].sort(),
    company: query.company?.toLowerCase(),
  };

  // Page size is left out on purpose: changing it should not break the cursor.
  const hash = filterHash({
    pattern: filters.pattern ?? null,
    tags: filters.tags,
    company: filters.company ?? null,
    sort: query.sort,
    dir: query.dir,
  });
  const after = query.cursor
    ? decodeCursor(query.cursor, hash, query.sort)
    : undefined;

  const [rows, total] = await Promise.all([
    findContactPage(db, filters, {
      sort: query.sort,
      dir: query.dir,
      after,
      limit: query.limit + 1,
    }),
    countContacts(db, filters, COUNT_CAP + 1),
  ]);

  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);

  const nextCursor =
    hasMore && last
      ? encodeCursor(
          {
            value: query.sort === "name" ? last.sortName : last.item.createdAt,
            id: last.item.id,
          },
          hash,
        )
      : null;

  return {
    items: page.map((row) => row.item),
    nextCursor,
    total: { value: Math.min(total, COUNT_CAP), capped: total > COUNT_CAP },
  };
}
