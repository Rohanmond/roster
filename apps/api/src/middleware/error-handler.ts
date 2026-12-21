import type { ErrorRequestHandler } from "express";
import { ErrorCode } from "@roster/shared";
import { AppError, STATUS_BY_CODE } from "../errors.js";

/** Four arguments is what makes Express treat this as an error handler. */
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof AppError) {
    res.status(STATUS_BY_CODE[error.code]).json({
      code: error.code,
      message: error.message,
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      ...error.details,
      requestId: req.id,
    });
    return;
  }

  // express.json() could not parse the body. That is the client's mistake, so
  // 400, and the raw body (which may hold a password) is never logged.
  if ((error as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({
      code: ErrorCode.VALIDATION_FAILED,
      message: "The request body is not valid JSON.",
      requestId: req.id,
    });
    return;
  }

  // express.json() refused a body over its limit (100 kB by default): 413,
  // not a 500, since the client sent too much.
  if ((error as { type?: string }).type === "entity.too.large") {
    res.status(413).json({
      code: ErrorCode.VALIDATION_FAILED,
      message: "The request is too large.",
      requestId: req.id,
    });
    return;
  }

  req.log?.error({ err: error }, "request failed");
  res.status(500).json({
    code: ErrorCode.INTERNAL,
    message: "Something went wrong.",
    requestId: req.id,
  });
};
