import {
  keepPreviousData,
  queryOptions,
  useQuery,
  useQueryClient,
  noop,
} from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { queryKeys } from "@/api/queryKeys";
import { contactsApi } from "./api";
import {
  type ListParams,
  listKey,
  type ListState,
  nextDir,
  parseListQuery,
  type SortDir,
  type SortKey,
  toApiParams,
  toSearchParams,
} from "./listQuery";

/**
 * One page of the list. The params are in the key, so each answer is filed
 * under the request that asked for it: a slow "jo" never replaces "john"
 * (test 9). `signal` cancels a request nobody is waiting for any more.
 */
export function useContacts(params: ListParams) {
  return useQuery({
    ...contactsQuery(params),
    // While the next page or search loads, keep showing the last one, dimmed.
    placeholderData: keepPreviousData,
  });
}

/**
 * One page's query, shared by `useContacts` and the pager's prefetch, so a
 * prefetched page is filed under exactly the key the list will ask for.
 * Fresh for 30 s, so a page prefetched on hover is shown without a refetch.
 */
export function contactsQuery(params: ListParams) {
  return queryOptions({
    queryKey: queryKeys.contacts.list(params),
    queryFn: ({ signal }) => contactsApi.list(params, signal),
    staleTime: 30_000,
  });
}

/**
 * Loads the next page while the pointer is on Next (or Next has focus), so
 * the click shows it at once. Does nothing on the last page.
 */
export function usePrefetchNextPage(
  state: ListState,
  nextCursor: string | null,
) {
  const queryClient = useQueryClient();
  return function prefetchNext() {
    if (!nextCursor) return;
    queryClient
      .query(contactsQuery(toApiParams({ ...state, cursor: nextCursor })))
      .catch(noop);
  };
}

/**
 * Company names starting with what was typed, for the filter menu. While the
 * next answer loads, the last suggestions stay, so the list does not flicker.
 */
export function useCompanyNames(prefix: string) {
  return useQuery({
    queryKey: queryKeys.contacts.companies(prefix),
    queryFn: ({ signal }) => contactsApi.companies(prefix, signal),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/**
 * The list's state, read from the URL, and the ways to change it. Any
 * component calls this directly: the URL is shared state, so nothing is passed
 * down as props or callbacks, and there is no copy to fall out of step.
 * Every change is a navigation, so Back works and a link can be shared.
 */
export function useListQuery() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = parseListQuery(searchParams);

  /**
   * Any change except paging returns to page 1, so the cursor is dropped first
   * and only a page change puts one back. Changes are worked out from the URL
   * as it is when the navigation runs, so two quick clicks never lose one.
   * `replace` is for typing: an entry per keystroke would make Back useless.
   */
  function update(
    changes: (current: ListState) => Partial<ListState>,
    { replace = false } = {},
  ) {
    setSearchParams(
      (params) => {
        const current = parseListQuery(params);
        return toSearchParams({
          ...current,
          cursor: null,
          ...changes(current),
        });
      },
      { replace },
    );
  }

  return {
    state,
    setSearch: (q: string) =>
      update(() => ({ q: q.trim() }), { replace: true }),
    /** The same column flips direction. A new column starts at its natural direction. */
    toggleSort: (sort: SortKey) =>
      update((current) => ({
        sort,
        dir: nextDir(sort, current),
      })),
    /** For the mobile sort choices, which name both column and direction. */
    setSort: (sort: SortKey, dir: SortDir) => update(() => ({ sort, dir })),
    setTags: (tags: string[]) => update(() => ({ tags })),
    setCompany: (company: string) =>
      update(() => ({ company: company.trim() })),
    clearSearch: () => update(() => ({ q: "" })),
    clearFilters: () => update(() => ({ tags: [], company: "" })),
    goToPage: (cursor: string | null) => update(() => ({ cursor })),
    /** Back to page 1 without a history entry, for a cursor the API refused. */
    resetPage: () => update(() => ({}), { replace: true }),
  };
}

const PREFIX = "roster.pages:";
/** Page 1 has no cursor. It is stored as "" so the list is plain strings. */
const FIRST = "";

export type PreviousPage =
  | { kind: "none" } // on page 1: Previous is disabled
  | { kind: "back"; cursor: string | null } // the page before, from this tab's history
  | { kind: "first" }; // a shared link to a later page: offer "First page"

function read(storageKey: string): string[] {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(storageKey) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * The API pages forward only, so the app remembers the cursors it has visited.
 * They live in sessionStorage, keyed by the list (search, filters and sort), so
 * Previous is still right after a refresh or after browser Back.
 *
 * No React state: the answer only changes when the URL does, and a URL change
 * re-renders the page, which reads it again here.
 */
export function useCursorHistory(state: ListState) {
  const storageKey = PREFIX + listKey(state);
  const here = state.cursor;

  /** Call before going to the next page: records the step from here to there. */
  function rememberNext(nextCursor: string) {
    const visited = read(storageKey);
    const at = visited.indexOf(here ?? FIRST);
    // Anything after this page belongs to an earlier walk through the list.
    const trail = at === -1 ? [here ?? FIRST] : visited.slice(0, at + 1);
    sessionStorage.setItem(storageKey, JSON.stringify([...trail, nextCursor]));
  }

  function previousPage(): PreviousPage {
    if (!here) return { kind: "none" };
    const visited = read(storageKey);
    const at = visited.indexOf(here);
    if (at <= 0) return { kind: "first" };
    const before = visited[at - 1];
    return { kind: "back", cursor: before ? before : null };
  }

  return { previous: previousPage(), rememberNext };
}
