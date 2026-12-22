import {
  type BulkAssignResult,
  type BulkRemoveResult,
  TAG_NAME_MAX,
  type TagRef,
  type WorkspaceTag,
} from "@roster/shared";
import { isUnconfirmed, RequestError } from "@/api/client";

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

/**
 * What the picker offers when removing. A tag on no contact can't be on the
 * selected ones, and there is nothing to create.
 */
export function removableTags(all: WorkspaceTag[], text: string): TagOptions {
  const inUse = all.filter((tag) => !tag.unused);
  return { ...tagOptions(inUse, text), createName: null };
}

/** "1 contact", or "3 contacts". */
export const contactsText = (n: number) =>
  n === 1 ? "1 contact" : `${n} contacts`;

function missingText(notFound: number): string[] {
  if (notFound === 0) return [];
  if (notFound === 1) return ["1 contact no longer exists."];
  return [`${notFound} contacts no longer exist.`];
}

const requestIdText = (error: unknown) =>
  error instanceof RequestError && error.requestId
    ? ` Request ID ${error.requestId}.`
    : "";

/** "Added VIP to 9 contacts. 3 already had it." The design spec's wording. */
export function bulkResultMessage(
  tagName: string,
  { applied, alreadyTagged, notFound }: BulkAssignResult,
): string {
  const parts = [`Added ${tagName} to ${contactsText(applied)}.`];
  if (alreadyTagged > 0) parts.push(`${alreadyTagged} already had it.`);
  return [...parts, ...missingText(notFound)].join(" ");
}

/** A bold line and a smaller one under it, as in Figma "Bulk tag removal". */
export interface TwoLines {
  title: string;
  detail?: string;
}

/** "Removed VIP from 3 contacts", then "7 selected contacts didn’t have VIP." */
export function bulkRemoveMessage(
  tagName: string,
  { removed, notTagged, notFound }: BulkRemoveResult,
): TwoLines {
  const parts = missingText(notFound);
  if (notTagged > 0) {
    const selected = notTagged === 1 ? "contact" : "contacts";
    parts.unshift(`${notTagged} selected ${selected} didn’t have ${tagName}.`);
  }
  return {
    title: `Removed ${tagName} from ${contactsText(removed)}`,
    detail: parts.join(" ") || undefined,
  };
}

/**
 * A refusal changed nothing. Without an answer the tag may already be gone, and
 * a second try would also remove it where someone has put it back since, so
 * say what Try again does.
 */
export function bulkRemoveFailure(tagName: string, error: unknown): TwoLines {
  if (isUnconfirmed(error)) {
    return {
      title: `Couldn’t confirm ${tagName} was removed.`,
      detail: `No answer came back, so it may have worked. Trying again removes ${tagName} from any of these contacts that have it now, even if someone just added it back.`,
    };
  }
  return {
    title: `Couldn’t remove ${tagName}. Try again.`,
    detail: `Your selection is still in place.${requestIdText(error)}`,
  };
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
  return `Couldn’t ${action} tag. ${reason}${requestIdText(error)}`;
}
