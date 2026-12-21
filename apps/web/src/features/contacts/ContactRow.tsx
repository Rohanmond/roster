import type { ContactListItem } from "@roster/shared";
import { Avatar } from "@/components/ui/Avatar";
import { TagPill } from "@/features/tags/TagPill";
import { initials } from "@/lib/initials";
import { avatarTone } from "@/lib/tones";
import { formatDate, fullName } from "./format";
import { cell } from "./tableCells";

/** One contact as a table row, in the Figma column order. */
export function ContactRow({ contact }: { contact: ContactListItem }) {
  const name = fullName(contact);
  return (
    <tr className="h-10 border-b border-border-subtle hover:bg-state-hover">
      <td className={cell}>
        <span className="flex items-center gap-2 font-medium">
          <Avatar initials={initials(name)} tone={avatarTone(contact.id)} />
          {name}
        </span>
      </td>
      <td className={cell}>{contact.company ?? ""}</td>
      <td className={`${cell} text-text-muted`}>{contact.email ?? ""}</td>
      <td className={`${cell} text-text-muted`}>{contact.phone ?? ""}</td>
      <td className="px-4">
        <span className="flex flex-wrap gap-1">
          {contact.tags.map((tag) => (
            <TagPill key={tag.id} name={tag.name} />
          ))}
        </span>
      </td>
      <td className={`${cell} text-right text-text-muted`}>
        {formatDate(contact.createdAt)}
      </td>
    </tr>
  );
}
