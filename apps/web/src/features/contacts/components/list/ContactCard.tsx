import type { ContactListItem } from "@roster/shared";
import { ChevronRight } from "lucide-react";
import type { ChangeEvent } from "react";
import { Link, useLocation } from "react-router";
import { Avatar } from "@/components/ui/Avatar";
import { TagPill } from "@/features/tags/components/TagPill";
import { initials } from "@/lib/initials";
import { avatarTone } from "@/lib/tones";
import { contactPath } from "@/routePaths";
import { fullName } from "@/features/contacts/utils/format";

/**
 * One contact on a phone: avatar, name, email and tags, as in Figma M1. The
 * whole card opens it. After Select, a checkbox sits at its left (Figma M6),
 * outside the link, so ticking never opens the contact.
 */
export function ContactCard({
  contact,
  selecting,
  selected,
  onToggle,
  selectable,
}: {
  contact: ContactListItem;
  selecting: boolean;
  selected: boolean;
  onToggle: (id: string) => void;
  selectable: boolean;
}) {
  const { search } = useLocation();
  const name = fullName(contact);
  const hasTags = contact.tags.length > 0;
  const cardClass = selected
    ? "border-accent-default bg-state-selected"
    : "border-border-subtle bg-surface-default hover:bg-state-hover";

  function onTick(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.checked !== selected) onToggle(contact.id);
  }

  return (
    <li className={`flex items-center rounded-lg border ${cardClass}`}>
      {selecting && (
        <label className="flex min-h-11 items-center self-stretch pl-3">
          <input
            type="checkbox"
            aria-label={`Select ${name}`}
            checked={selected}
            disabled={!selectable}
            onChange={onTick}
            className="size-4 accent-accent-default"
          />
        </label>
      )}
      <Link
        to={{ pathname: contactPath(contact.id), search }}
        data-contact-link={contact.id}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-3 active:bg-state-pressed"
      >
        <Avatar initials={initials(name)} tone={avatarTone(contact.id)} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate font-medium">{name}</p>
          {contact.email && (
            <p className="truncate text-small text-text-muted">
              {contact.email}
            </p>
          )}
          {hasTags && (
            <span className="flex min-w-0 flex-wrap items-center gap-1">
              {contact.tags.map((tag) => (
                <TagPill key={tag.id} name={tag.name} compact />
              ))}
            </span>
          )}
        </div>
        <ChevronRight
          size={16}
          aria-hidden="true"
          className="text-text-faint"
        />
      </Link>
    </li>
  );
}
