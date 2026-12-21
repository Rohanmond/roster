import { useLocation } from "react-router";
import { Banner } from "@/components/ui/Banner";
import { RoutePath } from "@/routePaths";

const SIGNED_OUT_TEXT =
  "You’ve been signed out. Your edits are still here. Sign in again, then save.";

/**
 * Shown while the session is gone and a draft is open (R18). Sign-in opens in
 * a new tab, so this page, and the draft on it, stays where it is.
 */
export function SignedOutBanner() {
  const { pathname, search } = useLocation();
  const redirect = new URLSearchParams({ redirect: pathname + search });
  return (
    <Banner tone="warning">
      <p>{SIGNED_OUT_TEXT}</p>
      <a
        href={`${RoutePath.signIn}?${redirect}`}
        target="_blank"
        rel="noreferrer"
        className="font-medium underline"
      >
        Sign in
      </a>
    </Banner>
  );
}
