import type { ErrorRequestHandler } from "express";
import { ErrorCode } from "@roster/shared";

/** Four arguments is what makes Express treat this as an error handler. */
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  req.log?.error({ err: error }, "request failed");

  res.status(500).json({
    code: ErrorCode.INTERNAL,
    message: "Something went wrong.",
    requestId: req.id,
  });
};
