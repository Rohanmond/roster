/** How the list shows names, dates and totals. */
import type { ContactListItem } from "@roster/shared";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** "Dec 18, 2026", the one date format the design spec uses everywhere. */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

const countFormat = new Intl.NumberFormat("en-US");

/** "48 contacts", "1 contact", or "1,000+ contacts" at the API's count cap. */
export function formatTotal(total: { value: number; capped: boolean }): string {
  const number = countFormat.format(total.value) + (total.capped ? "+" : "");
  const noun = total.value === 1 && !total.capped ? "contact" : "contacts";
  return `${number} ${noun}`;
}

/** "Maya Patel", or just "Maya" when there is no last name. */
export function fullName(
  contact: Pick<ContactListItem, "firstName" | "lastName">,
): string {
  return [contact.firstName, contact.lastName].filter(Boolean).join(" ");
}
