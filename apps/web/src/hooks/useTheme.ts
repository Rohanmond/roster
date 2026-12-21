import { useSyncExternalStore } from "react";
import { getTheme, subscribeTheme } from "@/lib/theme";

/** The current theme pick, re-rendering when it changes here or in another tab. */
export function useTheme() {
  return useSyncExternalStore(subscribeTheme, getTheme);
}
