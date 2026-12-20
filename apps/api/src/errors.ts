import { ErrorCode } from "@roster/shared";

/** Thrown by services. The error handler is the only thing that maps these to statuses. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fieldErrors?: Record<string, string>,
    /** Extra fields for the response body, such as `current` and `changes` on a 412. */
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const STATUS_BY_CODE: Record<ErrorCode, number> = {
  [ErrorCode.VALIDATION_FAILED]: 400,
  [ErrorCode.UNAUTHENTICATED]: 401,
  [ErrorCode.FORBIDDEN_ORIGIN]: 403,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.EMAIL_TAKEN]: 409,
  [ErrorCode.VERSION_CONFLICT]: 412,
  [ErrorCode.VERSION_REQUIRED]: 428,
  [ErrorCode.INTERNAL]: 500,
};
