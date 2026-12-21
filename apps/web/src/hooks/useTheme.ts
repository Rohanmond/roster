import { useSyncExternalStore } from "react";
import { readTheme, subscribeTheme } from "@/lib/theme";

/** The saved theme pick, re-rendering when it changes. */
export function useTheme() {
  return useSyncExternalStore(subscribeTheme, () => readTheme(localStorage));
}
