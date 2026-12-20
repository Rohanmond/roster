import type { RequestHandler } from "express";
import { ErrorCode } from "@roster/shared";
import { config } from "../config.js";
import { AppError } from "../errors.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Second layer against CSRF, behind SameSite=Lax.
 *
 * Only `Origin` is read. `Referer` is never used as a fallback, because
 * `Referrer-Policy: same-origin` strips it from every cross-origin request and the
 * usual fallback would then wave everything through. A write with no Origin is refused.
 */
export const originCheck: RequestHandler = (req, _res, next) => {
  if (SAFE.has(req.method)) return next();

  const origin = req.get("origin");
  if (origin !== config.appOrigin) {
    return next(
      new AppError(
        ErrorCode.FORBIDDEN_ORIGIN,
        "Request came from another site.",
      ),
    );
  }
  next();
};
