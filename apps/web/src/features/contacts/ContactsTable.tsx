import type { ContactListItem } from "@roster/shared";
import { WIDE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { ContactRow } from "./ContactRow";
import { SkeletonRow } from "./SkeletonRow";
import { SortHeader } from "./SortHeader";
import { useOpenContactId } from "./hooks/useContact";
import { headCell } from "./tableCells";

const SKELETON_ROWS = 12;

function SkeletonRows({ compact }: { compact: boolean }) {
  return Array.from({ length: SKELETON_ROWS }, (_, row) => (
    <SkeletonRow key={row} compact={compact} />
  ));
}

/**
 * Columns in the Figma order. The header sticks to the top of the scrolling
 * area, so it stays visible while the rows scroll under it. From 1280 px,
 * with a contact open beside the list, Email and Phone are hidden so the
 * table fits (design spec, "Desktop layout").
 */
export function ContactsTable({
  items,
  loading,
}: {
  items: ContactListItem[];
  loading: boolean;
}) {
  const openId = useOpenContactId();
  const wide = useMediaQuery(WIDE_QUERY);
  const compact = Boolean(openId) && wide;
  const rows = loading ? (
    <SkeletonRows compact={compact} />
  ) : (
    items.map((contact) => (
      <ContactRow
        key={contact.id}
        contact={contact}
        open={contact.id === openId}
        compact={compact}
      />
    ))
  );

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
          {!compact && (
            <th scope="col" className={headCell}>
              Email
            </th>
          )}
          {!compact && (
            <th scope="col" className={headCell}>
              Phone
            </th>
          )}
          <th scope="col" className={headCell}>
            Tags
          </th>
          <SortHeader column="created" label="Created" className="text-right" />
        </tr>
      </thead>

      <tbody>{rows}</tbody>
    </table>
  );
}
