import { CircleCheck } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
  type ShowToast,
  ToastContext,
  type ToastOptions,
} from "@/hooks/useToast";

const TOAST_MS = 5000;
/** A failure with an action stays longer, so there is time to press it. */
const ACTION_TOAST_MS = 10_000;

const toneClass = {
  success: "bg-success-bg text-success-fg",
  danger: "bg-danger-bg text-danger-fg",
};

interface Shown extends ToastOptions {
  id: number;
  message: string;
}

/**
 * Holds one toast at a time. The region is always on screen and empty until
 * a message arrives, so screen readers announce the text politely (`aria-live`, not
 * `role="status"`, which the empty states already use).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Shown | null>(null);
  const show = useCallback<ShowToast>((message, options = {}) => {
    setToast((last) => ({ id: (last?.id ?? 0) + 1, message, ...options }));
  }, []);
  const tone = toast?.tone ?? "success";

  useEffect(() => {
    if (!toast) return;
    const wait = toast.action ? ACTION_TOAST_MS : TOAST_MS;
    const timer = setTimeout(() => setToast(null), wait);
    return () => clearTimeout(timer);
  }, [toast]);

  function runAction() {
    const action = toast?.action;
    setToast(null);
    action?.onAction();
  }

  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            className={`pointer-events-auto flex max-w-xl items-center gap-3 rounded-md px-4 py-2 shadow-md ${toneClass[tone]}`}
          >
            {tone === "success" && (
              <CircleCheck
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0 self-start"
              />
            )}
            <div className="min-w-0 wrap-anywhere">
              <p className={toast.detail && "font-medium"}>{toast.message}</p>
              {toast.detail && (
                <p className="mt-0.5 text-small text-text-fg">{toast.detail}</p>
              )}
            </div>
            {toast.action && (
              <button
                type="button"
                className="shrink-0 font-medium underline"
                onClick={runAction}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
