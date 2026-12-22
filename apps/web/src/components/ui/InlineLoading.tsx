import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

/** A small spinner and what is loading, for a list inside a menu or a form. */
export function InlineLoading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-text-muted">
      <LoaderCircle
        size={16}
        aria-hidden="true"
        className="shrink-0 motion-safe:animate-spin"
      />
      {children}
    </p>
  );
}
