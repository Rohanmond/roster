import type { ContactListItem } from "@roster/shared";
import { ContactRow } from "./ContactRow";
import { SkeletonRow } from "./SkeletonRow";
import { SortHeader } from "./SortHeader";
import { headCell } from "./tableCells";

const SKELETON_ROWS = 12;

function SkeletonRows() {
  return Array.from({ length: SKELETON_ROWS }, (_, row) => (
    <SkeletonRow key={row} />
  ));
}

/**
 * Columns in the Figma order. The header sticks to the top of the scrolling
 * area, so it stays visible while the rows scroll under it.
 */
export function ContactsTable({
  items,
  loading,
}: {
  items: ContactListItem[];
  loading: boolean;
}) {
  return (
    <table
      className="w-full border-collapse text-left"
      aria-busy={loading || undefined}
    >
      <caption className="sr-only">Contacts</caption>
      <thead className="sticky top-0 z-10 h-9 bg-surface-subtle text-small text-text-muted shadow-[inset_0_-1px_0_var(--border-subtle)]">
        <tr>
          <SortHeader column="name" label="Name" />
          <th scope="col" className={headCell}>
            Company
          </th>
          <th scope="col" className={headCell}>
            Email
          </th>
          <th scope="col" className={headCell}>
            Phone
          </th>
          <th scope="col" className={headCell}>
            Tags
          </th>
          <SortHeader column="created" label="Created" className="text-right" />
        </tr>
      </thead>

      <tbody>
        {loading ? (
          <SkeletonRows />
        ) : (
          items.map((contact) => (
            <ContactRow key={contact.id} contact={contact} />
          ))
        )}
      </tbody>
    </table>
  );
}
