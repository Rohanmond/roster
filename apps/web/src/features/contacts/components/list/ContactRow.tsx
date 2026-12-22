import type { ContactListItem } from "@roster/shared";
import type { ChangeEvent } from "react";
import { Link, useLocation } from "react-router";
import { Avatar } from "@/components/ui/Avatar";
import { TagPill } from "@/features/tags/components/TagPill";
import { initials } from "@/lib/initials";
import { avatarTone } from "@/lib/tones";
import { contactPath } from "@/routePaths";
import { formatDate, fullName } from "@/features/contacts/utils/format";
import { cell, checkCell } from "./tableCells";

/** Open wins over selected: both use the selected tint, open adds the bar. */
function rowClassFor(open: boolean, selected: boolean): string {
  if (open)
    return "bg-state-selected shadow-[inset_2px_0_0_var(--accent-default)]";
  return selected ? "bg-state-selected" : "hover:bg-state-hover";
}

/** One line of text, cut with … at the column's edge, in full on hover. */
function CellText({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <span title={text} className="block truncate">
      {text}
    </span>
  );
}

/**
 * One contact as a table row, in the Figma column order. The name is a link
 * to the contact, keeping the list's query, so rows open from the keyboard.
 * The open contact's row stays highlighted, and so do ticked rows. `compact`
 * hides Email and Phone while the panel takes the right side.
 */
export function ContactRow({
  contact,
  open,
  selected,
  onToggle,
  selectable,
  compact,
}: {
  contact: ContactListItem;
  open: boolean;
  selected: boolean;
  onToggle: (id: string) => void;
  selectable: boolean;
  compact: boolean;
}) {
  const { search } = useLocation();
  const name = fullName(contact);
  const rowClass = rowClassFor(open, selected);
  const nameClass = open ? "text-accent-fg" : "";

  function onTick(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.checked !== selected) onToggle(contact.id);
  }

  return (
    <tr
      aria-current={open || undefined}
      className={`h-10 border-b border-border-subtle ${rowClass}`}
    >
      <td className={checkCell}>
        <input
          type="checkbox"
          aria-label={`Select ${name}`}
          checked={selected}
          disabled={!selectable}
          onChange={onTick}
          className="size-4 accent-accent-default"
        />
      </td>
      <td className={cell}>
        <span className="flex items-center gap-2 font-medium">
          <Avatar initials={initials(name)} tone={avatarTone(contact.id)} />
          <Link
            to={{ pathname: contactPath(contact.id), search }}
            data-contact-link={contact.id}
            title={name}
            className={`min-w-0 truncate hover:underline ${nameClass}`}
          >
            {name}
          </Link>
        </span>
      </td>
      <td className={cell}>
        <CellText text={contact.company} />
      </td>
      {!compact && (
        <td className={`${cell} text-text-muted`}>
          <CellText text={contact.email} />
        </td>
      )}
      {!compact && (
        <td className={`${cell} text-text-muted`}>
          <CellText text={contact.phone} />
        </td>
      )}
      <td className="px-4 py-1.5">
        <span className="flex flex-wrap items-center gap-1">
          {contact.tags.map((tag) => (
            <TagPill key={tag.id} name={tag.name} compact />
          ))}
        </span>
      </td>
      <td className={`${cell} text-right text-text-muted`}>
        {formatDate(contact.createdAt)}
      </td>
    </tr>
  );
}
