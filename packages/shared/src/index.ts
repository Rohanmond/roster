import { z } from "zod";

export const ErrorCode = {
  VALIDATION_FAILED: "VALIDATION_FAILED",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN_ORIGIN: "FORBIDDEN_ORIGIN",
  NOT_FOUND: "NOT_FOUND",
  EMAIL_TAKEN: "EMAIL_TAKEN",
  VERSION_CONFLICT: "VERSION_CONFLICT",
  VERSION_REQUIRED: "VERSION_REQUIRED",
  INTERNAL: "INTERNAL",
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export interface ApiError {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
  requestId?: string;
}

/** Trim every field. A blank optional field is NULL, never an empty string. */
const trimmed = z.string().trim();

export const signUpSchema = z.object({
  name: trimmed.min(1, "Enter a name").max(120),
  email: trimmed.min(1, "Enter an email").max(254).email("Enter a valid email"),
  password: z.string().min(12, "Use at least 12 characters").max(200),
});

export const signInSchema = z.object({
  email: trimmed.min(1, "Enter an email").max(254),
  password: z.string().min(1, "Enter a password").max(200),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

export interface CurrentUser {
  id: string;
  accountId: string;
  name: string;
  email: string;
}
