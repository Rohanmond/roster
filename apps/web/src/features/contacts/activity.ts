/** How an activity entry reads, from the design spec's activity line. */
import type { ActivityItem, ContactField } from "@roster/shared";
import { ActivityType } from "@roster/shared";

/** Field names as the panel labels them. */
export const FIELD_LABELS: Record<ContactField, string> = {
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  phone: "Phone",
  company: "Company",
};

export interface FieldLine {
  field: ContactField;
  label: string;
  from: string;
  to: string;
}

export interface ActivityText {
  /** "You", or the other person's name. */
  who: string;
  /** "updated 2 fields", "added a tag", "removed a tag". */
  what: string;
  /** One line per changed field, old → new. Empty for tag entries. */
  lines: FieldLine[];
  /** The tag added or removed. Null for field edits. */
  tagName: string | null;
}

/** An empty old or new value reads "blank". */
function shown(value: string | null): string {
  return value === null || value === "" ? "blank" : value;
}

export function describeActivity(
  item: ActivityItem,
  currentUserId: string | undefined,
): ActivityText {
  const who = item.actor.id === currentUserId ? "You" : item.actor.name;

  if ("tagName" in item.payload) {
    const what =
      item.type === ActivityType.TAG_ADDED ? "added a tag" : "removed a tag";
    return { who, what, lines: [], tagName: item.payload.tagName };
  }

  const changes = item.payload.changes;
  const lines = (Object.keys(changes) as ContactField[]).map((field) => ({
    field,
    label: FIELD_LABELS[field],
    from: shown(changes[field]?.from ?? null),
    to: shown(changes[field]?.to ?? null),
  }));
  const noun = lines.length === 1 ? "field" : "fields";
  return { who, what: `updated ${lines.length} ${noun}`, lines, tagName: null };
}
