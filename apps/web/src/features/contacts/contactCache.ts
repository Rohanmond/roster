import type { ContactDetail, ContactListPage } from "@roster/shared";
import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";

const LIST_KEY = [...queryKeys.contacts.all, "list"] as const;

/**
 * Puts a newer copy of a contact into every cached list page that shows it.
 * Only a higher version replaces a row, so an older answer arriving late can
 * never undo a newer one. Without this, the panel could say “Rohan” while the
 * row beside it still said “Roha” until the list refetched.
 */
export function updateListRows(
  queryClient: QueryClient,
  contact: ContactDetail,
) {
  queryClient.setQueriesData<ContactListPage>(
    { queryKey: LIST_KEY },
    (page) => {
      if (!page?.items.some((row) => isOlder(row, contact))) return page;
      return {
        ...page,
        items: page.items.map((row) =>
          isOlder(row, contact) ? { ...row, ...contact } : row,
        ),
      };
    },
  );
}

function isOlder(row: ContactDetail, contact: ContactDetail) {
  return row.id === contact.id && row.version < contact.version;
}

/**
 * The server just told us the latest copy of a contact (a fetch, a save, or
 * a 412's `current`). The panel's entry and the list rows take it, unless they
 * already hold a newer version, and the activity refetches to explain it.
 */
export function rememberContact(
  queryClient: QueryClient,
  contact: ContactDetail,
) {
  queryClient.setQueryData<ContactDetail>(
    queryKeys.contacts.detail(contact.id),
    (cached) => (cached && cached.version > contact.version ? cached : contact),
  );
  updateListRows(queryClient, contact);
  void queryClient.invalidateQueries({
    queryKey: queryKeys.contacts.activity(contact.id),
  });
}
