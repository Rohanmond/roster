import type {
  ContactListItem,
  ContactListPage,
  CurrentUser,
  TagRef,
} from "@roster/shared";

export const rohan: CurrentUser = {
  id: "u1",
  accountId: "a1",
  name: "Rohan Mondal",
  email: "rohan@roster.dev",
};

export const tags: TagRef[] = [
  { id: "t1", name: "Customer" },
  { id: "t2", name: "Lead" },
  { id: "t3", name: "Prospect" },
  { id: "t4", name: "VIP" },
];

let nextId = 1;

/** A contact with sensible defaults. Pass only what the test cares about. */
export function contact(
  overrides: Partial<ContactListItem> = {},
): ContactListItem {
  const id = String(nextId++);
  return {
    id,
    firstName: "Maya",
    lastName: "Patel",
    email: `maya${id}@acme.com`,
    phone: "+1 415 555 0100",
    company: "Acme Corp",
    tags: [],
    version: 1,
    createdAt: "2026-12-18T10:00:00.000Z",
    updatedAt: "2026-12-18T10:00:00.000Z",
    ...overrides,
  };
}

export function page(
  items: ContactListItem[],
  nextCursor: string | null = null,
): ContactListPage {
  return { items, nextCursor, total: { value: items.length, capped: false } };
}
