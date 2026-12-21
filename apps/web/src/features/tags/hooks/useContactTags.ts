import type { ContactDetail } from "@roster/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { setContactTags } from "@/features/contacts/contactCache";
import { type TagChoice, tagsApi } from "../api";

/**
 * Adds a tag to one contact (R12). It saves at once, with no version check:
 * tags never conflict. A new name creates the tag, so the tag list refetches.
 */
export function useAddTag(contactId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (choice: TagChoice) => tagsApi.add(contactId, choice),
    onSuccess: (saved, choice) => {
      setContactTags(queryClient, contactId, saved.tags);
      if ("name" in choice) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
      }
    },
  });
}

/** Removes one tag from one contact (R12). The answer is a bare 204. */
export function useRemoveTag(contactId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tagId: string) => tagsApi.remove(contactId, tagId),
    onSuccess: (_, tagId) => {
      const cached = queryClient.getQueryData<ContactDetail>(
        queryKeys.contacts.detail(contactId),
      );
      const tags = (cached?.tags ?? []).filter((tag) => tag.id !== tagId);
      setContactTags(queryClient, contactId, tags);
    },
  });
}
