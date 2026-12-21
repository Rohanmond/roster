import { useSyncExternalStore } from "react";

/** The design spec's breakpoint: the table and sidebar from 768 px up. */
export const DESKTOP_QUERY = "(min-width: 768px)";

/** Whether a media query matches now, re-rendering when that changes. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
  );
}
