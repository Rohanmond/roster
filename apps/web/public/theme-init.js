/* global window, document */
// Applies a saved theme pick before the first paint, so a dark pick on a
// light device never flashes light. Loaded by a plain <script src> in
// index.html: same origin, so the CSP's script-src 'self' allows it with no
// inline script. Keep the key and values in step with src/lib/theme.ts.
try {
  var saved = window.localStorage.getItem("roster-theme");
  if (saved === "light" || saved === "dark") {
    document.documentElement.dataset.theme = saved;
  }
} catch {
  // Blocked storage: the CSS follows the device.
}
