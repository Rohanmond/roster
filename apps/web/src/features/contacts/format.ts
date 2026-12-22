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

const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

const exactFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "full",
  timeStyle: "short",
});

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** "Today, 10:42 AM" for today, else "Dec 18, 2026, 10:42 AM". */
export function formatDateTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const day = sameDay(date, now) ? "Today" : dateFormat.format(date);
  return `${day}, ${timeFormat.format(date)}`;
}

/** An activity entry's time: "10:42 AM" for today, else "Dec 18, 2026". */
export function formatActivityTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  return sameDay(date, now) ? timeFormat.format(date) : dateFormat.format(date);
}

const MINUTE = 60_000;

/** "just now", "2 min ago", "3 hr ago", then the date and time. */
export function formatAgo(iso: string, now = new Date()): string {
  const minutes = Math.floor(
    (now.getTime() - new Date(iso).getTime()) / MINUTE,
  );
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`;
  return formatDateTime(iso, now);
}

/** The exact moment, for the tooltip on an activity time. */
export function formatExact(iso: string): string {
  return exactFormat.format(new Date(iso));
}

const countFormat = new Intl.NumberFormat("en-US");

/** "48 contacts", "1 contact", or "10,000+ contacts" above the API's count cap. */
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
