import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { SignOutContext, useSignOutGuard } from "../hooks/useSession";

export function SignOutBoundary({ children }: { children: ReactNode }) {
  const { signOut, locked, isPending } = useSignOutGuard();
  if (!locked)
    return <SignOutContext value={signOut}>{children}</SignOutContext>;
  if (isPending) {
    return (
      <main role="status" className="grid min-h-dvh place-items-center">
        Signing out…
      </main>
    );
  }
  return (
    <AuthLayout
      title="Sign out wasn’t confirmed"
      description="Your session may still be active. Check your connection and try again before leaving this device."
    >
      <Button variant="primary" onClick={signOut}>
        <RefreshCw size={14} aria-hidden="true" />
        Retry sign out
      </Button>
    </AuthLayout>
  );
}
