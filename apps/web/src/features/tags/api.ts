import type { TagRef } from "@roster/shared";
import { api } from "@/api/client";
import { ApiPath } from "@/api/paths";

/** The tags endpoints. Plain async functions: no React, no cache. */
export const tagsApi = {
  list: () => api.get<TagRef[]>(ApiPath.tags.list),
};
