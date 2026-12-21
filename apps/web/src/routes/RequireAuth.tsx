import { Navigate, Outlet, useLocation } from "react-router";
import { useUnsavedEdits } from "@/hooks/useUnsavedEdits";
import { useSession } from "@/features/auth/hooks/useSession";
import { RoutePath } from "@/routePaths";

/**
 * A layout route for pages that need a signed-in user. A signed-out visitor
 * goes to sign-in, carrying the whole address (query included) in `redirect`,
 * unless a form holds unsaved edits.
 */
export function RequireAuth() {
  const { data: user, isPending } = useSession();
  const { pathname, search } = useLocation();
  const unsavedEdits = useUnsavedEdits();

  // Render nothing until the first check answers, so the shell never flashes.
  if (isPending) return null;
  // A session that ends mid-edit must not take the form with it (R18): the
  // form shows a banner, and sign-in happens in another tab.
  if (!user && !unsavedEdits) {
    const query = new URLSearchParams({ redirect: pathname + search });
    return <Navigate to={`${RoutePath.signIn}?${query}`} replace />;
  }
  return <Outlet />;
}
