import { z, type ZodType } from "zod";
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

const uuid = z.string().uuid();

/**
 * An id from the URL. Anything that is not a uuid cannot name a row, so it is a
 * 404, and it never reaches Postgres, which would reject it with a 500.
 */
export function parseId(value: unknown, what = "contact"): string {
  const result = uuid.safeParse(value);
  if (result.success) return result.data;
  throw new AppError(ErrorCode.NOT_FOUND, `No such ${what}.`);
}
