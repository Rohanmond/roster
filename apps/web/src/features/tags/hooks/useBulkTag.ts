import type { BulkRemoveInput } from "@roster/shared";
import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { isUnconfirmed } from "@/api/client";
import {
  refreshAfterBulkTag,
  refreshTagList,
} from "@/features/contacts/cache/contactCache";
import { type TagChoice, tagsApi } from "../api";

export interface BulkTagInput {
  choice: TagChoice;
  contactIds: string[];
}

/**
 * The lists refetch, and so do the panel and activity of these contacts. The
 * tag may be new, back in use or on its last contact, so the tag list
 * refetches too.
 */
function refreshAfterBulk(queryClient: QueryClient, contactIds: string[]) {
  return Promise.all([
    refreshTagList(queryClient),
    refreshAfterBulkTag(queryClient, contactIds),
  ]);
}

/** Adds one tag to the selected contacts (R13). */
export function useBulkTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ choice, contactIds }: BulkTagInput) =>
      tagsApi.bulkAssign(choice, contactIds),
    onSuccess: (_, { contactIds }) =>
      refreshAfterBulk(queryClient, contactIds),
  });
}

/**
 * Removes one tag from the selected contacts. Without an answer the removal may
 * have been saved, so the same data refetches, and nobody waits for it.
 */
export function useBulkRemoveTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkRemoveInput) => tagsApi.bulkRemove(input),
    onSuccess: (_, { contactIds }) =>
      refreshAfterBulk(queryClient, contactIds),
    onError: (error, { contactIds }) => {
      if (isUnconfirmed(error)) void refreshAfterBulk(queryClient, contactIds);
    },
  });
}
