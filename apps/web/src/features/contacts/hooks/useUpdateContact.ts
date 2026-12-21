import {
  type ContactDetail,
  ErrorCode,
  type UpdateContactInput,
  type VersionConflict,
} from "@roster/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RequestError } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import { contactsApi } from "../api";
import { rememberContact } from "../contactCache";

/**
 * Saves a contact's changed fields against the version that was edited.
 *
 * - Saved: the answer replaces the cached contact and its list rows, the
 *   activity refetches, and the list refetches in case the change moved it.
 * - 412: nothing was saved, but the answer carries the latest contact. The
 *   panel and list take it at once, so that after a discard the panel shows
 *   the other person's change and its activity, not the stale copy. The open
 *   form keeps its own frozen base.
 */
export function useUpdateContact(contact: ContactDetail) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateContactInput) =>
      contactsApi.update(contact.id, contact.version, input),
    onSuccess: (saved) => {
      rememberContact(queryClient, saved);
      void queryClient.invalidateQueries({
        queryKey: [...queryKeys.contacts.all, "list"],
      });
    },
    onError: (error) => {
      if (
        error instanceof RequestError &&
        error.code === ErrorCode.VERSION_CONFLICT
      ) {
        const { current } = error.body as unknown as VersionConflict;
        rememberContact(queryClient, current);
      }
    },
  });
}
