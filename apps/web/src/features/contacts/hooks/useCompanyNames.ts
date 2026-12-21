import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { queryKeys } from "@/api/queryKeys";
import { contactsApi } from "../api";

const SUGGESTION_DELAY_MS = 250;

/**
 * Load suggestions when the menu opens. After that, wait for a pause in
 * typing before changing the query key, keeping the input responsive.
 * `enabled: false` asks nothing, for a picker that is closed.
 */
export function useCompanyNames(draft: string, enabled = true) {
  const [prefix, setPrefix] = useState(draft);

  useEffect(() => {
    if (draft === prefix) return;
    const timer = setTimeout(() => setPrefix(draft), SUGGESTION_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, prefix]);

  return useQuery({
    queryKey: queryKeys.contacts.companies(prefix),
    queryFn: ({ signal }) => contactsApi.companies(prefix, signal),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    enabled,
  });
}
