import type { ColumnType, Generated } from "kysely";
import type { ActivityType } from "@roster/shared";

/**
 * The tables as Kysely sees them, matching migrations/0001_init.sql. This is what
 * makes a misspelt column a compile error instead of a runtime one.
 *
 * `Generated<T>` has a database default, so inserts may leave it out.
 * `ColumnType<T, never, never>` is computed by Postgres and can never be written.
 */

export interface UsersTable {
  id: Generated<string>;
  account_id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: Generated<Date>;
}

export interface SessionsTable {
  id_hash: Buffer;
  user_id: string;
  expires_at: Date;
  created_at: Generated<Date>;
}

export interface ContactsTable {
  id: Generated<string>;
  account_id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  version: Generated<number>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  sort_name: ColumnType<string, never, never>;
  search_text: ColumnType<string, never, never>;
}

export interface TagsTable {
  id: Generated<string>;
  account_id: string;
  name: string;
}

export interface ContactTagsTable {
  contact_id: string;
  tag_id: string;
}

export interface ContactActivityTable {
  /** bigint identity. pg returns it as a string, and Postgres always generates it. */
  id: ColumnType<string, never, never>;
  account_id: string;
  contact_id: string;
  type: ActivityType;
  /** jsonb: read back as an object, written as a JSON string. */
  payload: ColumnType<unknown, string, string>;
  /** The contact's version after a field edit. Null for tag changes. */
  contact_version: number | null;
  actor_id: string;
  created_at: Generated<Date>;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
  contacts: ContactsTable;
  tags: TagsTable;
  contact_tags: ContactTagsTable;
  contact_activity: ContactActivityTable;
}
