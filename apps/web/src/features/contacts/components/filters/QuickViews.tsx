import { Users } from "lucide-react";
import { allContactsLink, tagViewLinks } from "@/features/contacts/utils/listQuery";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";
import { TagDot } from "@/features/tags/components/TagDot";
import { useTagsInUse } from "@/features/tags/hooks/useTags";
import { ViewLink } from "./ViewLink";

/**
 * "All contacts", then the tag views under a small "Quick views" label: every
 * tag on at least one contact, A–Z by name. A new tag appears, and an unused
 * one goes, as soon as the tag list refetches after the change.
 */
export function QuickViews() {
  const { state } = useListQuery();
  const { data: tags } = useTagsInUse();
  const all = allContactsLink(state);
  const views = tagViewLinks(
    state,
    tags?.map((tag) => tag.name),
  );
  const allIcon = (
    <Users
      size={16}
      aria-hidden="true"
      className="shrink-0 text-text-muted"
    />
  );

  return (
    <div className="flex flex-col gap-4 py-1">
      <ViewLink link={all} icon={allIcon} />
      {views.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <p className="px-2 pb-1 text-small font-medium text-text-muted">
            Quick views
          </p>
          <ul className="flex flex-col gap-0.5">
            {views.map((link) => (
              <li key={link.tag}>
                <ViewLink
                  link={link}
                  icon={<TagDot tag={link.tag ?? ""} className="mx-1" />}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
