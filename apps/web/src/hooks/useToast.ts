import { createContext, useContext } from "react";

export const ToastContext = createContext<(message: string) => void>(() => {});

/** Shows a short confirmation, such as "Maya Patel saved". */
export function useToast() {
  return useContext(ToastContext);
}
