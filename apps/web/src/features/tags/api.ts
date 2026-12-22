import type {
  AddTagInput,
  BulkAssignResult,
  BulkRemoveInput,
  BulkRemoveResult,
  ContactDetail,
  WorkspaceTag,
} from "@roster/shared";
import { api } from "@/api/client";
import { ApiPath } from "@/api/paths";

/** A tag picked from the list, or a new one to create by name. */
export type TagChoice = { tagId: string } | { name: string };

/** The tags endpoints. Plain async functions: no React, no cache. */
export const tagsApi = {
  list: () => api.get<WorkspaceTag[]>(ApiPath.tags.list),
  /** Adds a tag to one contact and answers with the contact, tags and all. */
  add: (contactId: string, choice: TagChoice) =>
    api.post<ContactDetail>(
      ApiPath.contacts.tags(contactId),
      choice satisfies AddTagInput,
    ),
  remove: (contactId: string, tagId: string) =>
    api.delete(ApiPath.contacts.tag(contactId, tagId)),
  /** Adds one tag to up to 500 contacts. Safe to repeat. */
  bulkAssign: (choice: TagChoice, contactIds: string[]) =>
    api.post<BulkAssignResult>(ApiPath.tags.bulkAssign, {
      ...choice,
      contactIds,
    }),
  /** Removes one tag from up to 500 contacts. Safe to repeat. */
  bulkRemove: (input: BulkRemoveInput) =>
    api.post<BulkRemoveResult>(ApiPath.tags.bulkRemove, input),
};
