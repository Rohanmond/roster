import { Navigate, Outlet, useLocation } from "react-router";
import { useSession } from "@/features/auth/hooks/useSession";
import { RoutePath } from "@/routePaths";

/**
 * A layout route for pages that need a signed-in user. A signed-out visitor
 * goes to sign-in, carrying the whole address (query included) in `redirect`.
 */
export function RequireAuth() {
  const { data: user, isPending } = useSession();
  const { pathname, search } = useLocation();

  // Render nothing until the first check answers, so the shell never flashes.
  if (isPending) return null;
  if (!user) {
    const query = new URLSearchParams({ redirect: pathname + search });
    return <Navigate to={`${RoutePath.signIn}?${query}`} replace />;
  }
  return <Outlet />;
}
