import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router";
import type { AppRouter } from "./router";

/**
 * The providers, and nothing else. The router and the cache come in as props,
 * so a test renders the same tree with memory history and a fresh cache.
 */
export function App({
  router,
  queryClient,
}: {
  router: AppRouter;
  queryClient: QueryClient;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
