import type { ListParams } from "@/features/contacts/utils/listQuery";

/**
 * Every TanStack Query cache key, built in one place. A key typed by hand in
 * two files can drift, and then an update writes to an entry nobody reads.
 *
 * Keys are arrays from general to specific, so `contacts.all` matches every
 * contact query at once (handy for "refetch everything after a save").
 */
export const queryKeys = {
  session: ["session"] as const,
  contacts: {
    all: ["contacts"] as const,
    list: (params: ListParams) => ["contacts", "list", params] as const,
    companies: (prefix: string) => ["contacts", "companies", prefix] as const,
    detail: (id: string) => ["contacts", "detail", id] as const,
    activity: (id: string) => ["contacts", "activity", id] as const,
  },
  tags: ["tags"] as const,
} as const;
