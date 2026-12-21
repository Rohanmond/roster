import type { ContactDetail } from "@roster/shared";
import {
  Building2,
  Calendar,
  Clock,
  Mail,
  Pencil,
  Phone,
  Tag as TagIcon,
  type LucideIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { TagPill } from "@/features/tags/TagPill";
import { initials } from "@/lib/initials";
import { avatarTone } from "@/lib/tones";
import { formatDate, formatDateTime, fullName } from "./format";

/**
 * The open contact's header and fields, as in Figma "contact open". Focus
 * moves to the name when a contact opens, so a keyboard or screen reader
 * user lands on what just appeared (design spec, accessibility checklist).
 */
export function ContactDetails({
  contact,
  onEdit,
}: {
  contact: ContactDetail;
  onEdit: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const name = fullName(contact);
  const hasTags = contact.tags.length > 0;
  const tags = hasTags ? (
    <span className="flex flex-wrap gap-1">
      {contact.tags.map((tag) => (
        <TagPill key={tag.id} name={tag.name} />
      ))}
    </span>
  ) : (
    <span className="text-text-muted">No tags yet.</span>
  );

  useEffect(() => {
    heading.current?.focus();
  }, [contact.id]);

  return (
    <div className="flex flex-col gap-5 px-5 pt-5">
      <div className="flex items-center gap-3">
        <Avatar
          initials={initials(name)}
          tone={avatarTone(contact.id)}
          size="large"
        />
        <div className="min-w-0 flex-1">
          <h2
            ref={heading}
            tabIndex={-1}
            className="truncate text-2xl font-semibold focus:outline-none"
          >
            {name}
          </h2>
          {contact.company && (
            <p className="truncate text-text-muted">{contact.company}</p>
          )}
        </div>
        <Button onClick={onEdit}>
          <Pencil size={14} aria-hidden="true" />
          Edit
        </Button>
      </div>

      <dl className="flex flex-col gap-3 border-y border-border-subtle py-4">
        <Field icon={Mail} label="Email">
          {contact.email ?? "—"}
        </Field>
        <Field icon={Phone} label="Phone">
          {contact.phone ?? "—"}
        </Field>
        <Field icon={Building2} label="Company">
          {contact.company ?? "—"}
        </Field>
        <Field icon={Calendar} label="Created">
          {formatDate(contact.createdAt)}
        </Field>
        <Field icon={Clock} label="Updated">
          {formatDateTime(contact.updatedAt)}
        </Field>
        <Field icon={TagIcon} label="Tags">
          {tags}
        </Field>
      </dl>
    </div>
  );
}

/** One labelled line: icon, label, value. */
function Field({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <dt className="flex w-28 shrink-0 items-center gap-2.5 text-text-muted">
        <Icon size={16} aria-hidden="true" />
        {label}
      </dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
