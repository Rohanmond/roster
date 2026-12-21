import type { ContactListPage } from "@roster/shared";
import { formatTotal } from "./format";
import { useSelection } from "./hooks/useSelection";
import { type ListState, sortLabel } from "./listQuery";

const linkClass = "font-medium text-accent-fg hover:underline";

/**
 * Phones only: "1,000+ contacts · Newest first · Select" above the cards, as
 * in Figma M1. While selecting it reads "3 selected · Cancel" (Figma M6).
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

  return (
    <div className="flex items-center justify-between gap-2 px-4 pt-2 text-small">
      <p className="text-text-muted">{text}</p>
      <button type="button" className={linkClass} onClick={onAction}>
        {action}
      </button>
    </div>
  );
}
