import { sql } from "kysely";
import type { TagRef, WorkspaceTag } from "@roster/shared";
import type { Db } from "../../db/connection.js";

/** Every tag, A–Z. One that no contact has is marked `unused`. */
export async function listTags(
  db: Db,
  accountId: string,
): Promise<WorkspaceTag[]> {
  return db
    .selectFrom("tags")
    .select((eb) => [
      "id",
      "name",
      eb
        .not(
          eb.exists(
            eb
              .selectFrom("contact_tags")
              .select("contact_tags.tag_id")
              .whereRef("contact_tags.tag_id", "=", "tags.id"),
          ),
        )
        .$castTo<boolean>()
        .as("unused"),
    ])
    .where("account_id", "=", accountId)
    .orderBy(sql`lower(name)`)
    .execute();
}

export async function findTagById(
  db: Db,
  accountId: string,
  id: string,
): Promise<TagRef | null> {
  const tag = await db
    .selectFrom("tags")
    .select(["id", "name"])
    .where("id", "=", id)
    .where("account_id", "=", accountId)
    .executeTakeFirst();
  return tag ?? null;
}

/**
 * The tag with this name in any letter case, created if it does not exist.
 * The unique index on lower(name) decides, so two people creating "VIP" and
 * "vip" at the same moment end up with one tag.
 */
export async function findOrCreateTag(
  db: Db,
  accountId: string,
  name: string,
): Promise<TagRef> {
  const inserted = await db
    .insertInto("tags")
    .values({ account_id: accountId, name })
    .onConflict((oc) => oc.expression(sql`account_id, lower(name)`).doNothing())
    .returning(["id", "name"])
    .executeTakeFirst();
  if (inserted) return inserted;

  return db
    .selectFrom("tags")
    .select(["id", "name"])
    .where("account_id", "=", accountId)
    .where((eb) =>
      eb(eb.fn("lower", ["name"]), "=", eb.fn("lower", [eb.val(name)])),
    )
    .executeTakeFirstOrThrow();
}

/** True when the tag was added, false when the contact already had it. */
export async function attachTag(
  db: Db,
  contactId: string,
  tagId: string,
): Promise<boolean> {
  const result = await db
    .insertInto("contact_tags")
    .values({ contact_id: contactId, tag_id: tagId })
    .onConflict((oc) => oc.doNothing())
    .executeTakeFirst();
  return result.numInsertedOrUpdatedRows === 1n;
}

/** True when the tag was removed, false when the contact did not have it. */
export async function detachTag(
  db: Db,
  contactId: string,
  tagId: string,
): Promise<boolean> {
  const result = await db
    .deleteFrom("contact_tags")
    .where("contact_id", "=", contactId)
    .where("tag_id", "=", tagId)
    .executeTakeFirst();
  return result.numDeletedRows === 1n;
}

/** Which of these ids are contacts in this account. */
export async function existingContactIds(
  db: Db,
  input: { accountId: string; contactIds: string[] },
): Promise<string[]> {
  const rows = await db
    .selectFrom("contacts")
    .select("id")
    .where("account_id", "=", input.accountId)
    .where("id", "in", input.contactIds)
    .execute();
  return rows.map((row) => row.id);
}

/** Tags contacts already known to exist. Returns the ids that were newly tagged. */
export async function attachTagMany(
  db: Db,
  input: { contactIds: string[]; tagId: string },
): Promise<string[]> {
  if (input.contactIds.length === 0) return [];
  const added = await db
    .insertInto("contact_tags")
    .values(
      input.contactIds.map((id) => ({ contact_id: id, tag_id: input.tagId })),
    )
    .onConflict((oc) => oc.doNothing())
    .returning("contact_id")
    .execute();
  return added.map((row) => row.contact_id);
}

/** Untags contacts already known to exist. Returns the ids that had the tag. */
export async function detachTagMany(
  db: Db,
  input: { contactIds: string[]; tagId: string },
): Promise<string[]> {
  if (input.contactIds.length === 0) return [];
  const removed = await db
    .deleteFrom("contact_tags")
    .where("tag_id", "=", input.tagId)
    .where("contact_id", "in", input.contactIds)
    .returning("contact_id")
    .execute();
  return removed.map((row) => row.contact_id);
}
