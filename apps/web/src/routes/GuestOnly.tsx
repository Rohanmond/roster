import { Navigate, Outlet, useSearchParams } from "react-router";
import { safeReturnPath } from "@/features/auth/utils/returnPath";
import { useSession } from "@/features/auth/hooks/useSession";

/**
 * A layout route for sign-in and sign-up. A signed-in user goes back to the
 * page they asked for, or to the contacts. That covers both "already signed
 * in" and "just signed in": the forms only update the session.
 */
export function GuestOnly() {
  const { data: user, isPending } = useSession();
  const [searchParams] = useSearchParams();

  if (isPending) return null;
  if (user) {
    return (
      <Navigate to={safeReturnPath(searchParams.get("redirect"))} replace />
    );
  }
  return <Outlet />;
}
