import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server";

// jsdom has no layout, so no matchMedia. Tests see the desktop layout unless
// a test sets `window.innerWidth` below 768 first.
window.matchMedia = (query: string) =>
  ({
    matches: query.includes("min-width: 768px") && window.innerWidth >= 768,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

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
