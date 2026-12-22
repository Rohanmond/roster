import type { ContactListPage } from "@roster/shared";
import { ListChecks, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatTotal } from "@/features/contacts/utils/format";
import { useSelection } from "@/features/contacts/hooks/useSelection";
import { type ListState, sortLabel } from "@/features/contacts/utils/listQuery";

/**
 * Phones only: "5,000 contacts · Newest first" and a Select button above the
 * cards, as in Figma M1. While selecting it reads "3 selected" with Cancel
 * (Figma M6). Both are secondary buttons with an icon, like the toolbar's,
 * so they read as buttons and keep the 44 px touch target.
 */
export function MobileSummary({
  page,
  state,
}: {
  page: ContactListPage;
  state: ListState;
}) {
  const selection = useSelection();
  const summary = `${formatTotal(page.total)} · ${sortLabel(state.sort, state.dir)}`;
  const text = selection.selecting ? `${selection.count} selected` : summary;
  const action = selection.selecting ? "Cancel" : "Select";
  const onAction = selection.selecting ? selection.clear : selection.start;
  const Icon = selection.selecting ? X : ListChecks;

  return (
    <div className="flex items-center justify-between gap-2 px-4 pt-3">
      <p className="min-w-0 truncate text-small text-text-muted">{text}</p>
      <Button className="shrink-0" onClick={onAction}>
        <Icon size={16} aria-hidden="true" />
        {action}
      </Button>
    </div>
  );
}
