import { useNavigate, useSearchParams } from "react-router";
import { PUBLIC_PATHS, RoutePath } from "@/routePaths";

/** Where a signed-in user lands when there is no safe place to go back to. */
export const HOME_PATH = RoutePath.contacts;

/**
 * The `?redirect=` value after sign-in, if it is a path inside this app.
 *
 * Anything else falls back to the contacts page, so a crafted link such as
 * `/sign-in?redirect=//evil.example` cannot send a user to another site after
 * they type their password (an "open redirect").
 */
export function safeReturnPath(raw: unknown): string {
  if (typeof raw !== "string") return HOME_PATH;
  // One leading slash: a path on this origin. `//host` and `/\host` are
  // protocol-relative and browsers treat both as another site.
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return HOME_PATH;
  }
  // Going "back" to a sign-in page would be a loop.
  const path = raw.split(/[?#]/)[0];
  if (PUBLIC_PATHS.includes(path ?? "")) return HOME_PATH;
  return raw;
}

/** After signing in or up: back to the page the user asked for, if it is safe. */
export function useReturnToRequestedPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  return () =>
    navigate(safeReturnPath(searchParams.get("redirect")), { replace: true });
}
