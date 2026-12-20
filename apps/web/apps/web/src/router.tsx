import type { QueryClient } from "@tanstack/react-query";
import {
  createBrowserRouter,
  createMemoryRouter,
  type LoaderFunctionArgs,
  redirect,
  type RouteObject,
} from "react-router";
import { RouteError } from "@/components/RouteError";
import { safeReturnPath } from "@/features/auth/returnPath";
import { loadSession } from "@/features/auth/session";
import { RoutePath } from "@/routePaths";

/** Signed in already? Go where the link pointed, or to the contacts. */
function publicOnly(queryClient: QueryClient) {
  return async ({ request }: LoaderFunctionArgs) => {
    const user = await loadSession(queryClient);
    if (user) {
      throw redirect(
        safeReturnPath(new URL(request.url).searchParams.get("redirect")),
      );
    }
    return null;
  };
}

/** Signed out? Go to sign-in, remembering the whole address, query included. */
function signedInOnly(queryClient: QueryClient) {
  return async ({ request }: LoaderFunctionArgs) => {
    const user = await loadSession(queryClient);
    if (!user) {
      const { pathname, search } = new URL(request.url);
      const query = new URLSearchParams({ redirect: pathname + search });
      throw redirect(`${RoutePath.signIn}?${query}`);
    }
    return null;
  };
}

/**
 * Each page loads its own code on first visit (`lazy`), so a visitor who only
 * signs in never downloads the contacts list, and the other way round.
 */
function routes(queryClient: QueryClient): RouteObject[] {
  return [
    {
      // Renders nothing while the first session check runs, so the shell never
      // flashes for a signed-out visitor.
      HydrateFallback: () => null,
      // Any page that throws lands here instead of a blank screen.
      ErrorBoundary: RouteError,
      children: [
        { path: RoutePath.home, loader: () => redirect(RoutePath.contacts) },
        {
          // Sign-in and sign-up stand alone, outside the shell.
          loader: publicOnly(queryClient),
          children: [
            {
              path: RoutePath.signIn,
              lazy: async () => ({
                Component: (await import("@/pages/SignInPage")).SignInPage,
              }),
            },
            {
              path: RoutePath.signUp,
              lazy: async () => ({
                Component: (await import("@/pages/SignUpPage")).SignUpPage,
              }),
            },
          ],
        },
        {
          loader: signedInOnly(queryClient),
          lazy: async () => ({
            Component: (await import("@/components/AppShell")).AppShell,
          }),
          children: [
            {
              path: RoutePath.contacts,
              lazy: async () => ({
                Component: (await import("@/pages/ContactsPage")).ContactsPage,
              }),
            },
          ],
        },
        // Any unknown address goes to the contacts (or on to sign-in).
        { path: "*", loader: () => redirect(RoutePath.contacts) },
      ],
    },
  ];
}

/**
 * Built by a function, not a module-level singleton, so a test can pass its own
 * QueryClient and start in memory at any address.
 */
export function createAppRouter(
  queryClient: QueryClient,
  memory?: { initialEntries: string[] },
) {
  return memory
    ? createMemoryRouter(routes(queryClient), memory)
    : createBrowserRouter(routes(queryClient));
}

export type AppRouter = ReturnType<typeof createAppRouter>;
