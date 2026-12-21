import path from "node:path";
import express, { type RequestHandler, type Router } from "express";

/**
 * The policy for the app's own pages. The API's JSON keeps its stricter
 * `default-src 'none'` from security-headers.ts. `connect-src 'self'` is enough
 * because the app and the API share one origin in production.
 */
export const PAGE_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
  "font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; " +
  "form-action 'self'; object-src 'none'";

const pageHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader("Content-Security-Policy", PAGE_CSP);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  next();
};

/**
 * Serves the built web app from `dir`, for a deploy where one server holds both.
 * Anything under /api is left alone. Hashed files under /assets are cached for a
 * year; every other file, index.html above all, is revalidated on each load so a
 * deploy shows up at once. Any other GET gets index.html, so a deep link such as
 * /contacts/123 opens the app and React Router takes it from there.
 */
export function webApp(dir: string): Router {
  const router = express.Router();
  const index = path.join(dir, "index.html");

  router.use((req, res, next) => {
    if (req.path === "/api" || req.path.startsWith("/api/")) return next("router");
    pageHeaders(req, res, next);
  });
  router.use(
    express.static(dir, {
      index: false,
      setHeaders(res, file) {
        const hashed = file.includes(`${path.sep}assets${path.sep}`);
        res.setHeader(
          "Cache-Control",
          hashed ? "public, max-age=31536000, immutable" : "no-cache",
        );
      },
    }),
  );
  router.get(/.*/, (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(index);
  });
  return router;
}
