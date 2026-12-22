import type { ContactListItem } from "@roster/shared";
import { type ChangeEvent, useEffect, useRef } from "react";
import { WIDE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { ContactRow } from "./ContactRow";
import { SkeletonRow } from "./SkeletonRow";
import { SortHeader } from "./SortHeader";
import { useOpenContactId } from "@/features/contacts/hooks/useContact";
import { useSelection } from "@/features/contacts/hooks/useSelection";
import { pageTicked } from "@/features/contacts/utils/selection";
import { checkCell, headCell } from "./tableCells";

const SKELETON_ROWS = 12;

function SkeletonRows({ compact }: { compact: boolean }) {
  return Array.from({ length: SKELETON_ROWS }, (_, row) => (
    <SkeletonRow key={row} compact={compact} />
  ));
}

/**
 * The header checkbox: ticks or unticks the visible page. It reads as mixed
 * when only some rows are ticked, which only a DOM property can show.
 */
function PageCheckbox({ ids, disabled }: { ids: string[]; disabled: boolean }) {
  const box = useRef<HTMLInputElement>(null);
  const selection = useSelection();
  const ticked = pageTicked(selection.ids, ids);

  useEffect(() => {
    if (box.current) box.current.indeterminate = ticked === "some";
  }, [ticked]);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    selection.setPage(ids, event.target.checked);
  }

  return (
    <input
      ref={box}
      type="checkbox"
      aria-label="Select all on this page"
      checked={ticked === "all"}
      disabled={disabled || ids.length === 0}
      onChange={onChange}
      className="size-4 accent-accent-default"
    />
  );
}

/**
 * Column widths, set here and not by the rows, so one long value can never
 * push the other columns off screen. Text that does not fit is cut with "…".
 * Tags have no width of their own: they take what is left.
 */
function Columns({ compact }: { compact: boolean }) {
  return (
    <colgroup>
      <col className="w-10" />
      <col className={compact ? "w-[28%]" : "w-[17%]"} />
      <col className={compact ? "w-[22%]" : "w-[15%]"} />
      {!compact && <col className="w-[22%]" />}
      {!compact && <col className="w-40" />}
      <col />
      <col className="w-32" />
    </colgroup>
  );
}

/**
 * Columns in the Figma order, after a checkbox column for bulk tagging. The
 * header sticks to the top of the scrolling area, so it stays visible while
 * the rows scroll under it. From 1280 px,
 * with a contact open beside the list, Email and Phone are hidden so the
 * table fits (design spec, "Desktop layout"). With every column shown, the
 * table keeps a minimum width and scrolls sideways below it.
 */
export function ContactsTable({
  items,
  loading,
  selectable = true,
}: {
  items: ContactListItem[];
  loading: boolean;
  /** Off while old rows wait for a new page or sort. */
  selectable?: boolean;
}) {
  const openId = useOpenContactId();
  const wide = useMediaQuery(WIDE_QUERY);
  const compact = Boolean(openId) && wide;
  const selection = useSelection();
  const ids = items.map((contact) => contact.id);
  const minWidth = compact ? "" : "min-w-262";
  const rows = loading ? (
    <SkeletonRows compact={compact} />
  ) : (
    items.map((contact) => (
      <ContactRow
        key={contact.id}
        contact={contact}
        open={contact.id === openId}
        selected={selection.ids.has(contact.id)}
        onToggle={selection.toggle}
        selectable={selectable}
        compact={compact}
      />
    ))
  );

  return (
    <table
      className={`w-full table-fixed border-collapse text-left ${minWidth}`}
      aria-busy={loading || undefined}
    >
      <caption className="sr-only">Contacts</caption>
      <Columns compact={compact} />
      <thead className="sticky top-0 z-10 h-9 bg-surface-subtle text-small text-text-muted shadow-[inset_0_-1px_0_var(--border-subtle)]">
        <tr>
          <th scope="col" className={checkCell}>
            <PageCheckbox ids={ids} disabled={!selectable} />
          </th>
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
