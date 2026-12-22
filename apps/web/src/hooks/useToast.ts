import { createContext, useContext } from "react";

export interface ToastOptions {
  /** "danger" for a failure. Success is the default. */
  tone?: "success" | "danger";
  /** A second, smaller line, such as who did not have the tag. */
  detail?: string;
  /** One button in the toast, such as Try again. */
  action?: { label: string; onAction: () => void };
}

export type ShowToast = (message: string, options?: ToastOptions) => void;

export const ToastContext = createContext<ShowToast>(() => {});

/** Shows a short message, such as "Maya Patel saved", or a failure with Try again. */
export function useToast() {
  return useContext(ToastContext);
}
