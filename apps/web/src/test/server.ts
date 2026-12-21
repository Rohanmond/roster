import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { ApiPath } from "@/api/paths";
import { page, rohan, tags } from "./fixtures";

/** The same base the app reads from VITE_API_URL (set in vite.config.ts for tests). */
export const API = "http://api.test/api";

/**
 * A signed-in user with an empty list. A test file overrides only what it is
 * about with `server.use(...)`, and `resetHandlers` brings these back after each test.
 */
const defaults = [
  http.get(`${API}${ApiPath.auth.me}`, () => HttpResponse.json(rohan)),
  http.get(`${API}${ApiPath.contacts.list}`, () => HttpResponse.json(page([]))),
  http.get(`${API}${ApiPath.tags.list}`, () => HttpResponse.json(tags)),
  http.get(`${API}${ApiPath.contacts.companies}`, () =>
    HttpResponse.json(["Acme Corp", "Aperture"]),
  ),
];

/** MSW answers HTTP calls in tests. */
export const server = setupServer(...defaults);
