import {
  keepPreviousData,
  noop,
  queryOptions,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { contactsApi } from "../api";
import { type ListParams, type ListState, toApiParams } from "../utils/listQuery";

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
