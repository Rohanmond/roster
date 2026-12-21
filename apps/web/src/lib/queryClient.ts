import { QueryClient } from "@tanstack/react-query";
import { RequestError } from "@/api/client";

/**
 * Retry once, but only when trying again can help: a dropped connection or a
 * 5xx. A 4xx (a validation error, an expired session, a missing contact) will
 * answer the same way, so it fails at once.
 */
export function retryTransient(failures: number, error: Error): boolean {
  const refused =
    error instanceof RequestError && error.status >= 400 && error.status < 500;
  return !refused && failures < 1;
}

/**
 * One factory for the app and the tests, so both use the same defaults.
 * Tests pass `retry: false`, so a failing request fails the test at once.
 */
export function createQueryClient({ retry = true } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: retry ? retryTransient : false,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });
}
