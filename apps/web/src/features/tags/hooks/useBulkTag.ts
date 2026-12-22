import { useMutation, useQueryClient } from "@tanstack/react-query";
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
 * Adds one tag to the selected contacts (R13). The lists refetch, and so do
 * the panel and activity of the tagged contacts. The tag may be new or back in
 * use, so the tag list refetches too.
 */
export function useBulkTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ choice, contactIds }: BulkTagInput) =>
      tagsApi.bulkAssign(choice, contactIds),
    onSuccess: (_, { contactIds }) =>
      Promise.all([
        refreshTagList(queryClient),
        refreshAfterBulkTag(queryClient, contactIds),
      ]),
  });
}
