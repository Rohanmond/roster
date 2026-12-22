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

/**
 * The longest values a save accepts. Older rows can be longer, so the list's
 * filters and suggestions below keep their own, wider limits.
 */
export const CONTACT_NAME_MAX = 50;
export const COMPANY_MAX = 100;
export const TAG_NAME_MAX = 25;

const atMost = (max: number) => `Use at most ${max} characters`;

/** Shown under the password on sign-up before any error, and used as its rule. */
export const PASSWORD_MIN = 10;

export const signUpSchema = z.object({
  name: trimmed.min(1, "Enter your name").max(120),
  email: trimmed
    .min(1, "Enter your email")
    .max(254)
    .email("Enter an email like name@company.com"),
  password: z
    .string()
    .min(1, "Enter your password")
    .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
    .max(200),
});

export const signInSchema = z.object({
  email: trimmed.min(1, "Enter your email").max(254),
  password: z.string().min(1, "Enter your password").max(200),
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

/** Rows per page when the request does not say. The pager shows it too. */
export const PAGE_SIZE = 50;
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;

/** `?tag=VIP` arrives as a string and `?tag=VIP&tag=Lead` as an array. Both become an array. */
const oneOrMany = z.preprocess(
  (value) => {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
  },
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
    q: optionalText(SEARCH_MAX).refine(
      (value) => value === undefined || value.length >= SEARCH_MIN,
      `Type at least ${SEARCH_MIN} characters`,
    ),
    tag: oneOrMany,
    company: optionalText(200),
    sort: z.enum(["created", "name"]).default("created"),
    dir: z.enum(["asc", "desc"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(PAGE_SIZE),
    // A name-sort cursor carries the sort name: up to 201 characters, for names
    // saved under the old limit of 100 each, of up to 3 bytes each, base64 encoded, so about 850. 2,048 leaves room.
    cursor: z.string().max(2048).optional(),
  })
  // Newest first and A–Z are the natural defaults for each sort.
  .transform((query) => ({
    ...query,
    dir: query.dir ?? (query.sort === "created" ? "desc" : "asc"),
  }));

export type ListContactsQuery = z.infer<typeof listContactsQuerySchema>;

/** How many company names `GET /contacts/companies` returns at most. */
export const COMPANY_SUGGESTIONS = 50;

/** `GET /contacts/companies?prefix=ac`: company names that start with what was typed. */
export const companySuggestionsQuerySchema = z.object({
  prefix: z.string().trim().max(200).default(""),
});

const tagRefSchema = z.object({ id: z.string().min(1), name: z.string() });
export type TagRef = z.infer<typeof tagRefSchema>;

/**
 * One tag from `GET /tags`. An unused tag is on no contact: the Add tag dialog
 * still offers it, and the sidebar and Filter menu leave it out.
 */
export interface WorkspaceTag extends TagRef {
  unused: boolean;
}

// Saved values can predate the edit limits. Validate the wire format without
// trimming or applying today's form rules to a contact received from the API.
const timestamp = z.string().datetime({ offset: true });
const contactSchema = z.object({
  id: z.string().min(1),
  firstName: z.string(),
  lastName: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  company: z.string().nullable(),
  tags: z.array(tagRefSchema),
  version: z.number().int().positive(),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type ContactListItem = z.infer<typeof contactSchema>;

export interface ContactListPage {
  items: ContactListItem[];
  nextCursor: string | null;
  total: { value: number; capped: boolean };
}

/* ---------- Editing a contact ---------- */

/** Trims, and turns a blank string into null, so blank is stored as NULL. */
const nullableText = (max: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    trimmed.max(max, atMost(max)).nullable(),
  );

/** A phone number holds 7 to 15 digits, in any layout: "+1 (415) 555-0142". */
export const PHONE_MIN_DIGITS = 7;
export const PHONE_MAX_DIGITS = 15;
const PHONE_MESSAGE = `Enter ${PHONE_MIN_DIGITS} to ${PHONE_MAX_DIGITS} digits`;

function hasPhoneDigits(value: string | null): boolean {
  if (value === null) return true;
  const digits = value.replace(/\D/g, "").length;
  return digits >= PHONE_MIN_DIGITS && digits <= PHONE_MAX_DIGITS;
}

/** The five editable fields. The form needs all of them; a PATCH only some. */
const contactFieldSchemas = {
  firstName: trimmed
    .min(1, "Enter a first name")
    .max(CONTACT_NAME_MAX, atMost(CONTACT_NAME_MAX)),
  lastName: nullableText(CONTACT_NAME_MAX),
  email: nullableText(254).refine(
    (value) => value === null || z.string().email().safeParse(value).success,
    "Enter an email like name@company.com",
  ),
  phone: nullableText(40).refine(hasPhoneDigits, PHONE_MESSAGE),
  company: trimmed
    .min(1, "Enter a company")
    .max(COMPANY_MAX, atMost(COMPANY_MAX)),
};

/** What the edit form checks before it sends anything. */
export const contactFormSchema = z.object(contactFieldSchemas).strict();

/** Changed fields only. A field that is absent is left alone; null clears it. */
export const updateContactSchema = z
  .object(contactFieldSchemas)
  .partial()
  .strict();

export type UpdateContactInput = z.infer<typeof updateContactSchema>;

/** The fields a person can edit, in the order the form shows them. */
export const CONTACT_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "company",
] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];

/** One contact. Same shape as a list row. */
export type ContactDetail = ContactListItem;

const actorSchema = z.object({ id: z.string().min(1), name: z.string() });
export type Actor = z.infer<typeof actorSchema>;

/** One field that changed after the version the client sent. Part of the 412 body. */
const fieldChangeSchema = z.object({
  field: z.enum(CONTACT_FIELDS),
  from: z.string().nullable(),
  to: z.string().nullable(),
  actor: actorSchema,
  at: timestamp,
});
export type FieldChange = z.infer<typeof fieldChangeSchema>;

export const versionConflictSchema = z.object({
  code: z.literal(ErrorCode.VERSION_CONFLICT),
  message: z.string(),
  requestId: z.string().optional(),
  current: contactSchema,
  changes: z.array(fieldChangeSchema),
});
export type VersionConflict = z.infer<typeof versionConflictSchema>;

/* ---------- Tags ---------- */

const tagName = trimmed
  .min(1, "Enter a tag name")
  .max(TAG_NAME_MAX, atMost(TAG_NAME_MAX));

/** A tag is picked by id, or created by name. Exactly one of the two. */
const tagChoice = {
  tagId: z.string().uuid().optional(),
  name: tagName.optional(),
};
const oneTag = (value: { tagId?: string; name?: string }) =>
  (value.tagId === undefined) !== (value.name === undefined);
const oneTagMessage = {
  message: "Pick a tag or type a new name",
  path: ["name"],
};

export const addTagSchema = z
  .object(tagChoice)
  .strict()
  .refine(oneTag, oneTagMessage);

/** The contacts of one bulk request. */
const bulkContactIds = z
  // Lowercased, so the same id sent in two letter cases counts once.
  .array(
    z
      .string()
      .uuid()
      .transform((id) => id.toLowerCase()),
  )
  .min(1, "Select at least one contact")
  .max(500, "Select at most 500 contacts");

export const bulkAssignSchema = z
  .object({ ...tagChoice, contactIds: bulkContactIds })
  .strict()
  .refine(oneTag, oneTagMessage);

/** Only an existing tag can be removed, so a name is not accepted. */
export const bulkRemoveSchema = z
  .object({ tagId: z.string().uuid(), contactIds: bulkContactIds })
  .strict();

export type AddTagInput = z.infer<typeof addTagSchema>;
export type BulkAssignInput = z.infer<typeof bulkAssignSchema>;
export type BulkRemoveInput = z.infer<typeof bulkRemoveSchema>;

export interface BulkAssignResult {
  applied: number;
  alreadyTagged: number;
  notFound: number;
}

export interface BulkRemoveResult {
  removed: number;
  /** Selected contacts that did not have the tag. */
  notTagged: number;
  notFound: number;
}

/* ---------- Activity ---------- */

/** Same pattern as ErrorCode: one object for values, one type derived from it. */
export const ActivityType = {
  CONTACT_UPDATED: "CONTACT_UPDATED",
  TAG_ADDED: "TAG_ADDED",
  TAG_REMOVED: "TAG_REMOVED",
} as const;

export type ActivityType = (typeof ActivityType)[keyof typeof ActivityType];

export interface ActivityItem {
  id: string;
  type: ActivityType;
  payload:
    | {
        changes: Partial<
          Record<ContactField, { from: string | null; to: string | null }>
        >;
      }
    | { tagId: string; tagName: string };
  /** The contact's version after a field edit. Null for tag changes. */
  contactVersion: number | null;
  actor: Actor;
  createdAt: string;
}

export interface ActivityPage {
  items: ActivityItem[];
  nextCursor: string | null;
}
