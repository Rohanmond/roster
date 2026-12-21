import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import {
  createMemoryRouter,
  type NavigateFunction,
  NavigationType,
  RouterProvider,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router";
import { App } from "@/App";
import { createQueryClient } from "@/lib/queryClient";

/**
 * Renders the whole app at `path`, with a fresh cache and in-memory history:
 * the same tree as main.tsx, with a memory router in place of the browser one.
 *
 * A small probe inside the router reports what the app is showing, so a test
 * can read the address and go Back without reaching into the router.
 */
export function renderApp(path: string) {
  const queryClient = createQueryClient({ retry: false });
  const seen = {
    location: "",
    action: NavigationType.Pop as NavigationType,
    navigate: null as NavigateFunction | null,
  };

  function Probe() {
    const { pathname, search } = useLocation();
    seen.location = pathname + search;
    seen.action = useNavigationType();
    seen.navigate = useNavigate();
    return null;
  }

  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <>
            <App />
            <Probe />
          </>
        ),
      },
    ],
    { initialEntries: [path] },
  );
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return {
    ...utils,
    queryClient,
    /** The address the app is showing, such as "/contacts?tag=VIP". */
    location: () => seen.location,
    /** Its query string. */
    query: () => new URLSearchParams(seen.location.split("?")[1] ?? ""),
    /** How the app got there: "PUSH", "REPLACE" or "POP". */
    navigationType: () => seen.action,
    /** Browser Back is `back(-1)`. */
    back: async (delta = -1) => {
      await seen.navigate?.(delta);
    },
  };
}
