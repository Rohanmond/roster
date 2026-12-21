import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server";

// jsdom has no layout, so no matchMedia. A `(min-width: Npx)` query matches
// when `window.innerWidth` is at least N. Tests see 1024 px (the sheet layout)
// unless a test sets another width first.
window.matchMedia = (query: string) => {
  const min = /min-width:\s*(\d+)px/.exec(query);
  return {
    matches: min ? window.innerWidth >= Number(min[1]) : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as MediaQueryList;
};

// Any request without a handler fails the test, so nothing reaches a real network.
beforeAll(async () => {
  server.listen({ onUnhandledRequest: "error" });
  // The pages are lazy chunks. Load them once here, so the first test in a
  // file does not spend its `findBy` time (1 s) compiling them on a slow CI box.
  await Promise.all([
    import("@/components/layout/AppShell"),
    import("@/pages/ContactsPage"),
    import("@/pages/SignInPage"),
    import("@/pages/SignUpPage"),
  ]);
});
afterEach(() => {
  window.innerWidth = 1024;
  // Vitest runs without globals, so Testing Library cannot unmount on its own.
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
