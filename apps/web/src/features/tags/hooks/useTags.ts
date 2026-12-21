import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { tagsApi } from "../api";

/** Every tag in the workspace, for the filter menu. Tags change rarely. */
export function useTags() {
  return useQuery({
    queryKey: queryKeys.tags,
    queryFn: tagsApi.list,
    staleTime: 60_000,
  });
}
