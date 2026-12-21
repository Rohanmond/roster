import type { ContactListItem } from "@roster/shared";
import { ChevronRight } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { TagPill } from "@/features/tags/TagPill";
import { initials } from "@/lib/initials";
import { avatarTone } from "@/lib/tones";
import { fullName } from "./format";

/** One contact on a phone: avatar, name, email and tags, as in Figma M1. */
export function ContactCard({ contact }: { contact: ContactListItem }) {
  const name = fullName(contact);
  const hasTags = contact.tags.length > 0;

  return (
    <li className="flex items-center gap-3 rounded-lg border border-border-subtle bg-surface-default p-3">
      <Avatar initials={initials(name)} tone={avatarTone(contact.id)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate font-medium">{name}</p>
        {contact.email && (
          <p className="truncate text-small text-text-muted">{contact.email}</p>
        )}
        {hasTags && (
          <span className="flex flex-wrap gap-1">
            {contact.tags.map((tag) => (
              <TagPill key={tag.id} name={tag.name} />
            ))}
          </span>
        )}
      </div>
      <ChevronRight size={16} aria-hidden="true" className="text-text-faint" />
    </li>
  );
}
