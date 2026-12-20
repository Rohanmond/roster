import { setupServer } from "msw/node";

/** The same base the app reads from VITE_API_URL (set in vite.config.ts for tests). */
export const API = "http://api.test/api";

/** MSW answers HTTP calls in tests. Each test file adds the handlers it needs. */
export const server = setupServer();
