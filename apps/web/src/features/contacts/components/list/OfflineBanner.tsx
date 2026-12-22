import { WifiOff } from "lucide-react";
import { useOnline } from "@/hooks/useOnline";

/**
 * Above the results while the browser is offline. The last loaded rows stay
 * on screen under it (TanStack Query keeps them), so the user can still read.
 */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;

  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-2 border-y border-border-subtle bg-surface-subtle px-4 py-2 text-small text-text-muted"
    >
      <WifiOff size={14} aria-hidden="true" />
      You’re offline. Showing the last loaded contacts; saving is paused.
    </div>
  );
}
