import { type ReactNode, useCallback, useEffect, useState } from "react";
import { ToastContext } from "@/hooks/useToast";

const TOAST_MS = 5000;

/**
 * Holds one toast at a time. The region is always on screen and empty until
 * a message arrives, so screen readers announce the text politely (`aria-live`, not
 * `role="status"`, which the empty states already use).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null,
  );
  const show = useCallback((message: string) => {
    setToast((last) => ({ id: (last?.id ?? 0) + 1, message }));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
      >
        {toast && (
          <p
            key={toast.id}
            className="rounded-md bg-success-bg px-4 py-2 text-success-fg shadow-md"
          >
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
