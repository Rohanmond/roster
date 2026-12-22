import {
  CONTACT_FIELDS,
  type ContactDetail,
  type ContactField,
  type UpdateContactInput,
} from "@roster/shared";

/** What the edit form holds: every field as text, with blank for "none". */
export type ContactFormValues = Record<ContactField, string>;

export const EMAIL_TAKEN_TEXT = "Another contact already uses this email";

export const FIELD_LABELS: Record<ContactField, string> = {
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  phone: "Phone",
  company: "Company",
};

/** The form starts from the saved contact, a missing value shown as blank. */
export function toFormValues(contact: ContactDetail): ContactFormValues {
  return {
    firstName: contact.firstName,
    lastName: contact.lastName ?? "",
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    company: contact.company ?? "",
  };
}

/** The same rule the API applies: trimmed, and blank means no value. */
export function normalizeText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * The fields whose text differs from the saved contact. Only these are sent,
 * so a save never overwrites a field the person did not touch.
 */
export function changedFields(
  contact: ContactDetail,
  values: ContactFormValues,
): UpdateContactInput {
  const saved = toFormValues(contact);
  const changes: Record<string, string | null> = {};
  for (const field of CONTACT_FIELDS) {
    const next = normalizeText(values[field]);
    if (next !== normalizeText(saved[field])) changes[field] = next;
  }
  return changes as UpdateContactInput;
}

/** "Dana", "Dana and Sam", "Dana, Sam and Lee". */
export function joinList(items: string[]): string {
  const last = items.at(-1);
  if (items.length < 2 || !last) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${last}`;
}

/** "Company", "Company and Email", "Company, Email and Phone". */
export function changedLabels(changes: UpdateContactInput): string {
  return joinList(
    CONTACT_FIELDS.filter((field) => field in changes).map(
      (field) => FIELD_LABELS[field],
    ),
  );
}
