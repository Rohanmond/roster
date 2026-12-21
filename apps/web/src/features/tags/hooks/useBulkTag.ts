import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { type TagChoice, tagsApi } from "../api";

export interface BulkTagInput {
  choice: TagChoice;
  contactIds: string[];
}

/**
 * Adds one tag to the selected contacts (R13). Any contact may now show the
 * tag, so every contact query refetches: lists, the open panel and its
 * activity. A new name creates the tag, so the tag list refetches too.
 */
export function useBulkTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ choice, contactIds }: BulkTagInput) =>
      tagsApi.bulkAssign(choice, contactIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
    },
  });
}
