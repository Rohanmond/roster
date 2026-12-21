/**
 * The colour theme. "system" follows the device; "light" and "dark" are the
 * user's own pick. The tokens in styles.css hold both values through
 * `light-dark()`, so the theme is only a `color-scheme`: no attribute means
 * follow the device, `data-theme` forces one.
 *
 * The pick in memory is the source of truth; localStorage only carries it to
 * the next visit and to other tabs. Storage can be blocked, full or throw on
 * the mere `window.localStorage` read, and none of that may break the app or
 * the switch. `public/theme-init.js` repeats the first read before the first
 * paint, so keep its key and values in step with this file.
 */
export type Theme = "system" | "light" | "dark";

export const THEMES: readonly Theme[] = ["system", "light", "dark"];

export const THEME_KEY = "roster-theme";

/** A saved value as a pick: anything unknown follows the device. */
export function parseTheme(saved: string | null | undefined): Theme {
  return THEMES.find((theme) => theme === saved) ?? "system";
}

/** Points the page's `color-scheme` at the pick. */
export function applyTheme(theme: Theme, root: HTMLElement) {
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
}

let current: Theme | null = null;
const listeners = new Set<() => void>();

/** The current pick, read from storage once and then kept in memory. */
export function getTheme(): Theme {
  current ??= parseTheme(safely(() => window.localStorage.getItem(THEME_KEY)));
  return current;
}

/** Applies the pick, keeps it in memory, tries to save it, and re-renders. */
export function setTheme(theme: Theme) {
  safely(() =>
    theme === "system"
      ? window.localStorage.removeItem(THEME_KEY)
      : window.localStorage.setItem(THEME_KEY, theme),
  );
  update(theme);
}

/**
 * For `useSyncExternalStore`. While anything listens, a pick made in another
 * tab (a `storage` event) is applied here too.
 */
export function subscribeTheme(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
    }
  };
}

/** `key` is null when another tab cleared all of storage. */
function onStorage(event: StorageEvent) {
  if (event.key !== THEME_KEY && event.key !== null) return;
  update(parseTheme(event.newValue));
}

function update(theme: Theme) {
  current = theme;
  applyTheme(theme, document.documentElement);
  for (const listener of listeners) listener();
}

/** Storage can throw (private mode, blocked cookies, a full quota). */
function safely<T>(run: () => T): T | null {
  try {
    return run();
  } catch {
    return null;
  }
}
