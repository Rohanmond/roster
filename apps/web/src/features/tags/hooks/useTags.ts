import type { WorkspaceTag } from "@roster/shared";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { tagsApi } from "../api";

const tagsQuery = queryOptions({
  queryKey: queryKeys.tags,
  queryFn: tagsApi.list,
  staleTime: 60_000,
});

const inUse = (tags: WorkspaceTag[]) => tags.filter((tag) => !tag.unused);

/** Every tag in the workspace, for the Add tag dialog and saved spellings. */
export function useTags() {
  return useQuery(tagsQuery);
}

/** Only the tags on at least one contact, for the sidebar and page heading. */
export function useTagsInUse() {
  return useQuery({ ...tagsQuery, select: inUse });
}
