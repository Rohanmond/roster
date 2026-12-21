import type { ContactDetail, UpdateContactInput } from "@roster/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { contactsApi } from "../api";

/**
 * Saves a contact's changed fields against the version that was edited. The
 * answer replaces the cached contact, and the list and activity refetch so
 * they show the change.
 */
export function useUpdateContact(contact: ContactDetail) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateContactInput) =>
      contactsApi.update(contact.id, contact.version, input),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.contacts.detail(contact.id), saved);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.contacts.activity(contact.id),
      });
      void queryClient.invalidateQueries({
        queryKey: [...queryKeys.contacts.all, "list"],
      });
    },
  });
}
