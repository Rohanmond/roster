import { QueryClient } from "@tanstack/react-query";

/**
 * One factory for the app and the tests, so both use the same defaults.
 * Tests pass `retry: false`, so a failing request fails the test at once.
 */
export function createQueryClient({ retry = true } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: retry ? 1 : false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
}
