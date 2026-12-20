import { QueryClient } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { App } from "@/App";
import { type AppRouter, createAppRouter } from "@/router";

/** Renders the whole app at `path`, with a fresh cache and in-memory history. */
export async function renderApp(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createAppRouter(queryClient, { initialEntries: [path] });
  const utils = render(<App router={router} queryClient={queryClient} />);
  // The first navigation runs its loaders (the session check) and any redirect.
  await waitFor(() => expect(router.state.initialized).toBe(true));
  return { ...utils, router, queryClient };
}

/** The address the app is showing, such as "/contacts?tag=VIP". */
export function currentPath(router: AppRouter): string {
  const { pathname, search } = router.state.location;
  return pathname + search;
}

/** The query string of the address the app is showing. */
export function currentQuery(router: AppRouter): URLSearchParams {
  return new URLSearchParams(router.state.location.search);
}
