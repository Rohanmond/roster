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

/* ---------- Contacts list ---------- */

/** `?tag=VIP` arrives as a string and `?tag=VIP&tag=Lead` as an array. Both become an array. */
const oneOrMany = z.preprocess(
  (value) =>
    value === undefined ? [] : Array.isArray(value) ? value : [value],
  z.array(trimmed.min(1).max(60)).max(20, "Pick at most 20 tags"),
);

/** A blank optional query param means "not set". */
const optionalText = (max: number) =>
  trimmed
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

export const listContactsQuerySchema = z
  .object({
    q: optionalText(100).refine(
      (value) => value === undefined || value.length >= 2,
      "Type at least 2 characters",
    ),
    tag: oneOrMany,
    company: optionalText(200),
    sort: z.enum(["created", "name"]).default("created"),
    dir: z.enum(["asc", "desc"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    cursor: z.string().max(500).optional(),
  })
  // Newest first and A–Z are the natural defaults for each sort.
  .transform((query) => ({
    ...query,
    dir: query.dir ?? (query.sort === "created" ? "desc" : "asc"),
  }));

export type ListContactsQuery = z.infer<typeof listContactsQuerySchema>;

export interface TagRef {
  id: string;
  name: string;
}

export interface ContactListItem {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  tags: TagRef[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContactListPage {
  items: ContactListItem[];
  nextCursor: string | null;
  total: { value: number; capped: boolean };
}
