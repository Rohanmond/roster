import type { ContactListItem } from "@roster/shared";
import { ContactCard } from "./ContactCard";
import { useSelection } from "@/features/contacts/hooks/useSelection";

const SKELETON_CARDS = 6;

/** Placeholder cards with the real card's shape. Static, like the table's. */
function SkeletonCards() {
  return Array.from({ length: SKELETON_CARDS }, (_, index) => (
    <li
      key={index}
      aria-hidden="true"
      className="flex items-center gap-3 rounded-lg border border-border-subtle p-3"
    >
      <span className="size-6 shrink-0 rounded-full bg-state-hover" />
      <span className="flex flex-1 flex-col gap-2">
        <span className="h-2 w-32 rounded-full bg-state-hover" />
        <span className="h-2 w-44 rounded-full bg-state-hover" />
        <span className="h-4 w-14 rounded bg-state-hover" />
      </span>
    </li>
  ));
}

/** The list under 768 px: cards instead of a table (design spec, "Mobile"). */
export function ContactCards({
  items,
  loading,
  selectable = true,
}: {
  items: ContactListItem[];
  loading: boolean;
  /** Off while old cards wait for a new page or sort. */
  selectable?: boolean;
}) {
  const selection = useSelection();
  return (
    <ul
      aria-label="Contacts"
      aria-busy={loading || undefined}
      className="flex flex-col gap-2 px-4 py-2"
    >
      {loading ? (
        <SkeletonCards />
      ) : (
        items.map((contact) => (
          <ContactCard
            key={contact.id}
            contact={contact}
            selecting={selection.selecting}
            selected={selection.ids.has(contact.id)}
            onToggle={selection.toggle}
            selectable={selectable}
          />
        ))
      )}
    </ul>
  );
}
