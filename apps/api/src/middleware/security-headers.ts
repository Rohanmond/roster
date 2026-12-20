import type { RequestHandler } from "express";

/** The API returns JSON only, so nothing it sends is ever rendered as a page. */
export const securityHeaders: RequestHandler = (req, res, next) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; frame-ancestors 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  // Every answer is per-user and can change at any moment (a tag added never
  // bumps the version), so nothing may be cached or revalidated.
  res.setHeader("Cache-Control", "no-store");
  // Our ETag is the contact's version, for If-Match on saves. It does not cover
  // tags, so it must never be used to answer 304 Not Modified to a GET.
  delete req.headers["if-none-match"];
  next();
};
