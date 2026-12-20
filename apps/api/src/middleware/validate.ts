import type { ZodType, z } from "zod";
import { ErrorCode } from "@roster/shared";
import { AppError } from "../errors.js";

/** Turns a Zod failure into one 400 with a message per field. */
export function validate<S extends ZodType>(
  schema: S,
  body: unknown,
): z.infer<S> {
  const result = schema.safeParse(body);
  if (result.success) return result.data;

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] ??= issue.message;
  }
  throw new AppError(
    ErrorCode.VALIDATION_FAILED,
    "Check the highlighted fields.",
    fieldErrors,
  );
}
