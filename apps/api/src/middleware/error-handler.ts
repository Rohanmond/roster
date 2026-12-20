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

  req.log?.error({ err: error }, "request failed");
  res.status(500).json({
    code: ErrorCode.INTERNAL,
    message: "Something went wrong.",
    requestId: req.id,
  });
};
