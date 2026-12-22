import { sql } from "kysely";
import {
  ActivityType,
  type ActivityItem,
  type FieldChange,
} from "@roster/shared";
import type { Db } from "../../db/connection.js";

export interface NewActivity {
  accountId: string;
  contactId: string;
  type: ActivityType;
  payload: unknown;
  contactVersion: number | null;
  actorId: string;
}

/** Called inside the caller's transaction, so the change and its record land together. */
export async function insertActivity(
  db: Db,
  entry: NewActivity,
): Promise<void> {
  await db
    .insertInto("contact_activity")
    .values({
      account_id: entry.accountId,
      contact_id: entry.contactId,
      type: entry.type,
      payload: JSON.stringify(entry.payload),
      contact_version: entry.contactVersion,
      actor_id: entry.actorId,
    })
    .execute();
}

/** One row per contact, in one statement. Used by bulk tagging and removal. */
export async function insertTagActivityMany(
  db: Db,
  input: {
    type: typeof ActivityType.TAG_ADDED | typeof ActivityType.TAG_REMOVED;
    accountId: string;
    contactIds: string[];
    tag: { id: string; name: string };
    actorId: string;
  },
): Promise<void> {
  if (input.contactIds.length === 0) return;
  const payload = JSON.stringify({
    tagId: input.tag.id,
    tagName: input.tag.name,
  });
  await db
    .insertInto("contact_activity")
    .values(
      input.contactIds.map((contactId) => ({
        account_id: input.accountId,
        contact_id: contactId,
        type: input.type,
        payload,
        actor_id: input.actorId,
      })),
    )
    .execute();
}

/** Newest first. `beforeId` is the last id of the previous page. */
export async function listActivity(
  db: Db,
  input: {
    accountId: string;
    contactId: string;
    beforeId?: string;
    limit: number;
  },
): Promise<ActivityItem[]> {
  let query = db
    .selectFrom("contact_activity as a")
    .innerJoin("users as u", "u.id", "a.actor_id")
    .select([
      "a.id",
      "a.type",
      "a.payload",
      "a.contact_version",
      "a.created_at",
      "u.id as actor_id",
      "u.name as actor_name",
    ])
    .where("a.account_id", "=", input.accountId)
    .where("a.contact_id", "=", input.contactId)
    .orderBy("a.id", "desc")
    .limit(input.limit);
  if (input.beforeId) {
    query = query.where("a.id", "<", sql<string>`${input.beforeId}::bigint`);
  }

  const rows = await query.execute();
  return rows.map((row) => ({
    id: String(row.id),
    type: row.type,
    payload: row.payload as ActivityItem["payload"],
    contactVersion: row.contact_version,
    actor: { id: row.actor_id, name: row.actor_name },
    createdAt: row.created_at.toISOString(),
  }));
}

/**
 * Every field edit made after `version`, oldest first, one entry per field.
 * This is the `changes` list in a 412, so the client can show who changed what.
 *
 * `jsonb_each` turns each edit's `changes` object into one row per field. Kysely
 * has no builder for that, so this one is written with its `sql` template, which
 * still sends every value as a parameter.
 */
export async function fieldChangesSince(
  db: Db,
  input: { accountId: string; contactId: string; version: number },
): Promise<FieldChange[]> {
  const { rows } = await sql<{
    field: FieldChange["field"];
    from: string | null;
    to: string | null;
    actor_id: string;
    actor_name: string;
    created_at: Date;
  }>`
    SELECT ch.key AS field, ch.value->>'from' AS "from", ch.value->>'to' AS "to",
           u.id AS actor_id, u.name AS actor_name, a.created_at
    FROM contact_activity a
    JOIN users u ON u.id = a.actor_id
    CROSS JOIN LATERAL jsonb_each(a.payload->'changes') AS ch
    WHERE a.account_id = ${input.accountId} AND a.contact_id = ${input.contactId}
       AND a.type = ${ActivityType.CONTACT_UPDATED} AND a.contact_version > ${input.version}
    ORDER BY a.id, ch.key
  `.execute(db);

  return rows.map((row) => ({
    field: row.field,
    from: row.from,
    to: row.to,
    actor: { id: row.actor_id, name: row.actor_name },
    at: row.created_at.toISOString(),
  }));
}
