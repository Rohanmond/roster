/**
 * Every React Query cache key, built in one place. A key typed by hand in two
 * files can drift, and then an update writes to an entry nobody reads.
 *
 * Keys are arrays from general to specific, so one prefix can match a whole
 * group of queries at once.
 */
export const queryKeys = {
  session: ["session"] as const,
} as const;
