import { setupServer } from "msw/node";

/** MSW answers fetch calls in tests. Each test file adds its own handlers. */
export const server = setupServer();

/** The same base the app reads from VITE_API_URL (set in vite.config.ts for tests). */
export const API = "http://api.test/api";
