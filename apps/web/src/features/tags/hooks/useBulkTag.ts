import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { refreshAfterBulkTag } from "@/features/contacts/contactCache";
import { type TagChoice, tagsApi } from "../api";

export interface BulkTagInput {
  choice: TagChoice;
  contactIds: string[];
}

/**
 * Adds one tag to the selected contacts (R13). The lists refetch, and so do
 * the panel and activity of the tagged contacts. A new name creates the tag,
 * so the tag list refetches too.
 */
export function useBulkTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ choice, contactIds }: BulkTagInput) =>
      tagsApi.bulkAssign(choice, contactIds),
    onSuccess: (_, { choice, contactIds }) => {
      if ("name" in choice) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
      }
      return refreshAfterBulkTag(queryClient, contactIds);
    },
  });
}
