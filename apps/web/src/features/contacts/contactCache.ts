import type { ContactDetail, ContactListPage, TagRef } from "@roster/shared";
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
      // Returning the same page still marks it fresh. Skip the write entirely.
      if (!page?.items.some((row) => isOlder(row, contact))) return undefined;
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
 * What a finished detail fetch should store: the fetched contact, unless the
 * cache already holds a newer version. A GET that started before a save or a
 * 412 can finish after it; without this its older copy would win.
 */
export function newestDetail(
  queryClient: QueryClient,
  fetched: ContactDetail,
): ContactDetail {
  const cached = queryClient.getQueryData<ContactDetail>(
    queryKeys.contacts.detail(fetched.id),
  );
  return cached && cached.version > fetched.version ? cached : fetched;
}

/**
 * A save or a 412's `current` gave us the latest copy of a contact.
 * The panel's entry and the list rows take it, unless they
 * already hold a newer version, and the activity refetches to explain it.
 * The lists refetch too: the change can move the contact in or out of a
 * filter, a search, the sort order or the total, which a row swap can't fix.
 */
export async function rememberContact(
  queryClient: QueryClient,
  contact: ContactDetail,
) {
  const lists = { queryKey: LIST_KEY };
  const activity = { queryKey: queryKeys.contacts.activity(contact.id) };
  // Invalidation can reuse a pending first GET. Cancel before patching rows
  // because cancellation restores the state from before the request.
  await Promise.all([
    queryClient.cancelQueries(lists),
    queryClient.cancelQueries(activity),
  ]);

  queryClient.setQueryData<ContactDetail>(
    queryKeys.contacts.detail(contact.id),
    (cached) => (cached && cached.version > contact.version ? cached : contact),
  );
  updateListRows(queryClient, contact);
  void queryClient.invalidateQueries(activity);
  void queryClient.invalidateQueries(lists);
}

/**
 * A tag was added or removed. Tag changes never bump the version, so the
 * version rule above can't apply: the panel entry and every row with this ID
 * take the new tags as they are. The activity refetches for the new entry,
 * and the lists refetch, since a tag filter may now include or drop the row.
 */
export function setContactTags(
  queryClient: QueryClient,
  contactId: string,
  tags: TagRef[],
) {
  queryClient.setQueryData<ContactDetail>(
    queryKeys.contacts.detail(contactId),
    (cached) => cached && { ...cached, tags },
  );
  queryClient.setQueriesData<ContactListPage>(
    { queryKey: LIST_KEY },
    (page) => {
      // Returning the same page would still count as a fresh write and undo
      // an invalidation. `undefined` skips the write for pages without the row.
      if (!page?.items.some((row) => row.id === contactId)) return undefined;
      return {
        ...page,
        items: page.items.map((row) =>
          row.id === contactId ? { ...row, tags } : row,
        ),
      };
    },
  );
  void queryClient.invalidateQueries({
    queryKey: queryKeys.contacts.activity(contactId),
  });
  void queryClient.invalidateQueries({ queryKey: LIST_KEY });
}
