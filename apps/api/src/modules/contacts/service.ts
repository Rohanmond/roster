import type { Db } from "../../db/connection.js";
import {
  ActivityType,
  COMPANY_SUGGESTIONS,
  CONTACT_FIELDS,
  ErrorCode,
  type ActivityPage,
  type ContactDetail,
  type ContactListPage,
  type CurrentUser,
  type ListContactsQuery,
  type UpdateContactInput,
} from "@roster/shared";
import { AppError } from "../../errors.js";
import {
  fieldChangesSince,
  insertActivity,
  listActivity,
} from "../activity/repository.js";
import { decodeCursor, encodeCursor, filterHash } from "./cursor.js";
import {
  contactExists,
  countContacts,
  findCompanyNames,
  findContactById,
  findContactPage,
  updateContactFields,
  type ListFilters,
} from "./repository.js";
import { toPrefixPattern, toSearchPattern } from "./search.js";

/** One extra match distinguishes exactly 10,000 contacts from 10,000+. */
const COUNT_CAP = 10_000;
const ACTIVITY_PAGE = 5;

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
  // "first name" and not "name": names once sorted by last name, and a link
  // saved then would open at the wrong place, so its cursor must not match.
  const hash = filterHash({
    pattern: filters.pattern ?? null,
    tags: filters.tags,
    company: filters.company ?? null,
    sort: query.sort === "name" ? "first name" : query.sort,
    dir: query.dir,
  });
  const after = query.cursor
    ? decodeCursor(query.cursor, hash, query.sort)
    : undefined;

  // One snapshot for both reads. Run side by side on two connections they
  // could see different commits, and a page of matches would come back with a
  // total of 0. REPEATABLE READ gives the page and the count the same view of
  // the table; the cost is that they run one after the other.
  const [rows, total] = await db
    .transaction()
    .setIsolationLevel("repeatable read")
    .execute(async (trx) => {
      const page = await findContactPage(trx, filters, {
        sort: query.sort,
        dir: query.dir,
        after,
        limit: query.limit + 1,
      });
      return [page, await countContacts(trx, filters, COUNT_CAP + 1)] as const;
    });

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

function notFound(): AppError {
  return new AppError(ErrorCode.NOT_FOUND, "No such contact.");
}

export async function getContact(
  db: Db,
  accountId: string,
  id: string,
): Promise<ContactDetail> {
  const contact = await findContactById(db, accountId, id);
  if (!contact) throw notFound();
  return contact;
}

/**
 * Saves the changed fields if `version` is still current.
 *
 * - Something changed: one UPDATE and one activity row, in one transaction.
 * - Nothing changed: nothing is written, and the version does not move.
 * - Someone saved first: 412 with the latest contact and every field change since.
 */
export async function updateContact(
  db: Db,
  user: CurrentUser,
  id: string,
  version: number,
  input: UpdateContactInput,
): Promise<ContactDetail> {
  let saved: ContactDetail | null;
  try {
    // One transaction: the UPDATE and its activity row commit together, or neither
    // does. Kysely commits when the callback returns and rolls back if it throws.
    saved = await db.transaction().execute(async (trx) => {
      const result = await updateContactFields(trx, {
        accountId: user.accountId,
        id,
        version,
        fields: input,
      });
      if (!result) return null; // nothing written

      const changes: Record<
        string,
        { from: string | null; to: string | null }
      > = {};
      for (const field of CONTACT_FIELDS) {
        const to = input[field];
        if (to !== undefined && to !== result.before[field]) {
          changes[field] = { from: result.before[field], to };
        }
      }
      await insertActivity(trx, {
        accountId: user.accountId,
        contactId: id,
        type: ActivityType.CONTACT_UPDATED,
        payload: { changes },
        contactVersion: result.version,
        actorId: user.id,
      });
      return findContactById(trx, user.accountId, id);
    });
  } catch (error) {
    // No "is this email free?" check first. The unique index decides.
    if ((error as { code?: string }).code === "23505") {
      throw new AppError(
        ErrorCode.EMAIL_TAKEN,
        "That email is already in use.",
        {
          email: "Another contact already uses this email.",
        },
      );
    }
    throw error;
  }
  if (saved) return saved;

  // Both reads run in one REPEATABLE READ transaction, so they see the same
  // snapshot. Read separately, a third save landing between them would return
  // `current` at version 2 with `changes` running to version 3.
  const { current, changes } = await db
    .transaction()
    .setIsolationLevel("repeatable read")
    .execute(async (trx) => {
      const contact = await findContactById(trx, user.accountId, id);
      if (!contact || contact.version === version) {
        return { current: contact, changes: [] };
      }
      return {
        current: contact,
        changes: await fieldChangesSince(trx, {
          accountId: user.accountId,
          contactId: id,
          version,
        }),
      };
    });
  if (!current) throw notFound();
  if (current.version !== version) {
    throw new AppError(
      ErrorCode.VERSION_CONFLICT,
      "Someone else saved this contact first.",
      undefined,
      { current, changes },
    );
  }
  return current; // the save changed nothing
}

export async function listContactActivity(
  db: Db,
  accountId: string,
  contactId: string,
  cursor: string | undefined,
): Promise<ActivityPage> {
  if (!(await contactExists(db, accountId, contactId))) throw notFound();

  const rows = await listActivity(db, {
    accountId,
    contactId,
    beforeId: cursor,
    limit: ACTIVITY_PAGE + 1,
  });
  const items = rows.slice(0, ACTIVITY_PAGE);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > ACTIVITY_PAGE && last ? last.id : null,
  };
}

/** Company names for the filter menu's suggestions. */
export function listCompanyNames(
  db: Db,
  accountId: string,
  prefix: string,
): Promise<string[]> {
  return findCompanyNames(db, {
    accountId,
    pattern: toPrefixPattern(prefix),
    limit: COMPANY_SUGGESTIONS,
  });
}
