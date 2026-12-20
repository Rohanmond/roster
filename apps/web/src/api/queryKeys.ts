/**
 * Every TanStack Query cache key, built in one place. A key typed by hand in
 * two files can drift, and then an update writes to an entry nobody reads.
 */
export const queryKeys = {
  session: ["session"] as const,
} as const;
