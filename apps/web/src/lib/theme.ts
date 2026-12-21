/**
 * The colour theme. "system" follows the device; "light" and "dark" are the
 * user's own pick, kept in localStorage. The tokens in styles.css hold both
 * values through `light-dark()`, so the theme is only a `color-scheme`:
 * no attribute means follow the device, `data-theme` forces one.
 */
export type Theme = "system" | "light" | "dark";

export const THEMES: readonly Theme[] = ["system", "light", "dark"];

export const THEME_KEY = "roster-theme";

/** The saved pick, or "system" when nothing (or nonsense) is saved. */
export function readTheme(storage: Pick<Storage, "getItem">): Theme {
  const saved = safely(() => storage.getItem(THEME_KEY));
  return THEMES.find((theme) => theme === saved) ?? "system";
}

/** Points the page's `color-scheme` at the pick. */
export function applyTheme(theme: Theme, root: HTMLElement) {
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
}

const listeners = new Set<() => void>();

/** Saves the pick, applies it, and tells every `useTheme` to re-render. */
export function setTheme(theme: Theme) {
  safely(() =>
    theme === "system"
      ? localStorage.removeItem(THEME_KEY)
      : localStorage.setItem(THEME_KEY, theme),
  );
  applyTheme(theme, document.documentElement);
  for (const listener of listeners) listener();
}

/** For `useSyncExternalStore`: re-render when the pick changes. */
export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Storage can throw (private mode, blocked cookies). The theme is never worth a crash. */
function safely<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null;
  }
}
