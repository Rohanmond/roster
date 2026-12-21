import type { ContactDetail } from "@roster/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import {
  refreshTagList,
  setContactTags,
} from "@/features/contacts/contactCache";
import { type TagChoice, tagsApi } from "../api";

/**
 * Tag changes on one contact run one at a time. Tags never bump the version,
 * so nothing else could tell a late answer from a fresh one: an add that
 * answers after a later remove would put the removed tag back.
 */
const scopeFor = (contactId: string) => ({ id: `contact-tags:${contactId}` });

/**
 * Adds a tag to one contact (R12). It saves at once, with no version check:
 * tags never conflict. A new name creates the tag, so the tag list refetches.
 */
export function useAddTag(contactId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (choice: TagChoice) => tagsApi.add(contactId, choice),
    scope: scopeFor(contactId),
    onSuccess: (saved, choice) => {
      const tagList = "name" in choice && refreshTagList(queryClient);
      return Promise.all([
        tagList,
        setContactTags(queryClient, contactId, saved.tags),
      ]);
    },
  });
}

/** Removes one tag from one contact (R12). The answer is a bare 204. */
export function useRemoveTag(contactId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tagId: string) => tagsApi.remove(contactId, tagId),
    scope: scopeFor(contactId),
    onSuccess: (_, tagId) => {
      const cached = queryClient.getQueryData<ContactDetail>(
        queryKeys.contacts.detail(contactId),
      );
      const tags = (cached?.tags ?? []).filter((tag) => tag.id !== tagId);
      return setContactTags(queryClient, contactId, tags);
    },
  });
}
