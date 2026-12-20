import type { QueryClient } from "@tanstack/vue-query";
import { createRouter, type RouterHistory } from "vue-router";
import { safeReturnPath } from "@/features/auth/returnPath";
import { loadSession } from "@/features/auth/useSession";
import { RoutePath } from "@/routePaths";

declare module "vue-router" {
  interface RouteMeta {
    /** Sign-in and sign-up: no shell, and a signed-in user is sent on to the app. */
    public?: boolean;
  }
}

/**
 * Built by a function, not a module-level singleton, so a test can pass memory
 * history and its own QueryClient.
 */
export function createAppRouter(
  history: RouterHistory,
  queryClient: QueryClient,
) {
  const router = createRouter({
    history,
    routes: [
      { path: RoutePath.home, redirect: RoutePath.contacts },
      {
        path: RoutePath.signIn,
        component: () => import("@/pages/SignIn.vue"),
        meta: { public: true },
      },
      {
        path: RoutePath.signUp,
        component: () => import("@/pages/SignUp.vue"),
        meta: { public: true },
      },
      {
        path: RoutePath.contacts,
        component: () => import("@/pages/Contacts.vue"),
      },
      // Any unknown address goes to the contacts (or to sign-in, via the guard).
      { path: "/:pathMatch(.*)*", redirect: RoutePath.contacts },
    ],
  });

  router.beforeEach(async (to) => {
    const user = await loadSession(queryClient).catch(() => null);

    if (to.meta.public) {
      // Already signed in: go where the link pointed, or to the contacts.
      return user ? safeReturnPath(to.query["redirect"]) : true;
    }
    if (!user) {
      // Remember the whole address, query included, so filters survive sign-in.
      return { path: RoutePath.signIn, query: { redirect: to.fullPath } };
    }
    return true;
  });

  return router;
}
