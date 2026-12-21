import type { BulkAssignResult, TagRef } from "@roster/shared";
import { RequestError } from "@/api/client";

/** The API's limit on a tag name. */
export const TAG_NAME_MAX = 40;

export interface TagOptions {
  /** Existing tags that contain the text, in the workspace's order. */
  matches: TagRef[];
  /** The typed name, when no tag has it yet, ignoring letter case. */
  createName: string | null;
}

/**
 * What the tag picker offers for `text`. Tags the contact already has are
 * left out, and so is "Create" for a name that exists in any letter case,
 * because the API would only find that tag again.
 */
export function tagOptions(
  all: TagRef[],
  text: string,
  skipIds: ReadonlySet<string> = new Set(),
): TagOptions {
  const typed = text.trim();
  const lower = typed.toLowerCase();
  const matches = all.filter(
    (tag) => !skipIds.has(tag.id) && tag.name.toLowerCase().includes(lower),
  );
  const exists = all.some((tag) => tag.name.toLowerCase() === lower);
  const fits = typed.length > 0 && typed.length <= TAG_NAME_MAX;
  return { matches, createName: fits && !exists ? typed : null };
}

const contacts = (n: number) => (n === 1 ? "1 contact" : `${n} contacts`);

/** "Added VIP to 9 contacts. 3 already had it." The design spec's wording. */
export function bulkResultMessage(
  tagName: string,
  { applied, alreadyTagged, notFound }: BulkAssignResult,
): string {
  const parts = [`Added ${tagName} to ${contacts(applied)}.`];
  if (alreadyTagged > 0) parts.push(`${alreadyTagged} already had it.`);
  if (notFound === 1) parts.push("1 contact no longer exists.");
  if (notFound > 1) parts.push(`${notFound} contacts no longer exist.`);
  return parts.join(" ");
}

/**
 * "Couldn’t add tag. Network error." The reason comes from the error's kind,
 * never its text, and the request ID is added when the server sent one.
 */
export function tagFailureMessage(
  action: "add" | "remove",
  error: unknown,
): string {
  const network = error instanceof RequestError && error.status === 0;
  const reason = network
    ? "Network error."
    : "Something went wrong on our side.";
  const id =
    error instanceof RequestError && error.requestId
      ? ` Request ID ${error.requestId}.`
      : "";
  return `Couldn’t ${action} tag. ${reason}${id}`;
}
