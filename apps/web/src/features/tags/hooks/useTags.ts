import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { tagsApi } from "../api";

/** The tags on at least one contact, for the sidebar, Filter menu and picker. */
export function useTags() {
  return useQuery({
    queryKey: queryKeys.tags,
    queryFn: tagsApi.list,
    staleTime: 60_000,
  });
}
