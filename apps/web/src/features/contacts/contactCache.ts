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
export function rememberContact(
  queryClient: QueryClient,
  contact: ContactDetail,
) {
  return patchThenRefresh(queryClient, contact.id, () => {
    queryClient.setQueryData<ContactDetail>(
      queryKeys.contacts.detail(contact.id),
      (cached) =>
        cached && cached.version > contact.version ? cached : contact,
    );
    updateListRows(queryClient, contact);
  });
}

/**
 * The order every write after a change follows: cancel the pending list and
 * activity GETs, write the cache, then refetch them. Invalidation alone can
 * reuse a pending first GET, whose old answer would then win. Cancelling
 * first matters because a cancel puts back the state from before the
 * request, so it must finish before `write` runs.
 */
export async function patchThenRefresh(
  queryClient: QueryClient,
  contactId: string,
  write: () => void,
) {
  const lists = { queryKey: LIST_KEY };
  const activity = { queryKey: queryKeys.contacts.activity(contactId) };
  await Promise.all([
    queryClient.cancelQueries(lists),
    queryClient.cancelQueries(activity),
  ]);
  write();
  void queryClient.invalidateQueries(activity);
  void queryClient.invalidateQueries(lists);
}

/** A list page, or the panel entry or activity of one of `ids`. */
function touchesAny(queryKey: readonly unknown[], ids: ReadonlySet<string>) {
  const [root, kind, id] = queryKey;
  if (root !== LIST_KEY[0]) return false;
  if (kind === LIST_KEY[1]) return true;
  return (kind === "detail" || kind === "activity") && ids.has(String(id));
}

/**
 * After a bulk tag: the lists (a tag filter may now match), and the panel
 * and activity of the tagged contacts only. Company suggestions and other
 * contacts are left alone. Pending GETs are cancelled first, as above.
 */
export async function refreshAfterBulkTag(
  queryClient: QueryClient,
  contactIds: string[],
) {
  const ids = new Set(contactIds);
  const filters = {
    predicate: (query: { queryKey: readonly unknown[] }) =>
      touchesAny(query.queryKey, ids),
  };
  await queryClient.cancelQueries(filters);
  void queryClient.invalidateQueries(filters);
}

/**
 * A tag was added or removed. Tag changes never bump the version, so the
 * version rule above can't apply: the panel entry and every row with this ID
 * take the new tags as they are. Because no version orders them, a pending
 * panel GET is cancelled first (its older tags would otherwise win), and the
 * panel refetches after the write: a bulk tag runs outside this contact's
 * mutation scope, so this answer can be older than one the bulk refresh
 * already brought in. The activity and the lists refetch as after any change.
 */
export async function setContactTags(
  queryClient: QueryClient,
  contactId: string,
  tags: TagRef[],
) {
  const detail = { queryKey: queryKeys.contacts.detail(contactId) };
  await queryClient.cancelQueries(detail);
  await patchThenRefresh(queryClient, contactId, () =>
    writeTags(queryClient, contactId, tags),
  );
  void queryClient.invalidateQueries(detail);
}

function writeTags(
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
}

/**
 * A tag was added or removed, so the set of tags in use may have changed: the
 * tag list (the sidebar, the Filter menu and the Add tag dialog) refetches. A pending first GET is cancelled first: invalidation alone would
 * reuse it, and its list from before the change would win.
 */
export async function refreshTagList(queryClient: QueryClient) {
  const tags = { queryKey: queryKeys.tags };
  await queryClient.cancelQueries(tags);
  void queryClient.invalidateQueries(tags);
}
