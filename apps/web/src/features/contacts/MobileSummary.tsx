import type { ContactListPage } from "@roster/shared";
import { formatTotal } from "./format";
import { type ListState, sortLabel } from "./listQuery";

/** Phones only: "1,000+ contacts · Newest first" above the cards, as in Figma M1. */
export function MobileSummary({
  page,
  state,
}: {
  page: ContactListPage;
  state: ListState;
}) {
  const text = `${formatTotal(page.total)} · ${sortLabel(state.sort, state.dir)}`;
  return <p className="px-4 pt-2 text-small text-text-muted">{text}</p>;
}
