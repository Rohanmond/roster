import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { contactsApi } from "../api";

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
