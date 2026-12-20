import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { App } from "@/App";
import { createQueryClient } from "@/lib/queryClient";

/**
 * Renders the whole app at `path`, with a fresh cache and in-memory history:
 * the same tree as main.tsx, with MemoryRouter in place of BrowserRouter.
 * `location()` returns the address the app is showing, such as "/contacts?tag=VIP".
 */
export function renderApp(path: string) {
  const queryClient = createQueryClient({ retry: false });
  let current = "";

  function TrackLocation() {
    const { pathname, search } = useLocation();
    current = pathname + search;
    return null;
  }

  const utils = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <TrackLocation />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...utils, queryClient, location: () => current };
}
