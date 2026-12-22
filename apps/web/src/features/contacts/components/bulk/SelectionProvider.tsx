import { type ReactNode, useState } from "react";
import { useToast } from "@/hooks/useToast";
import { listKey } from "@/features/contacts/utils/listQuery";
import { type Selection, SelectionContext } from "@/features/contacts/hooks/useSelection";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";
import {
  SELECTION_MAX,
  type SelectionChange,
  toggleOne,
  togglePage,
} from "@/features/contacts/utils/selection";

const CAP_TEXT = `You can select up to ${SELECTION_MAX} contacts.`;

interface Stored {
  /** The list the ticks belong to: search, filters and sort, not the page. */
  list: string;
  ids: ReadonlySet<string>;
  selecting: boolean;
}

const none: ReadonlySet<string> = new Set();

/**
 * Holds the selection for the contacts page. The ticks are stored with the
 * list they were made on. When the search, filters or sort change, the
 * selection is reset during render (React's pattern for adjusting state to
 * a new prop), so going back to the old list never brings old ticks back.
 * The page is not part of the list key, so the ticks carry across pages.
 */
export function SelectionProvider({ children }: { children: ReactNode }) {
  const { state } = useListQuery();
  const list = listKey(state);
  const [stored, setStored] = useState<Stored>({
    list,
    ids: none,
    selecting: false,
  });
  const toast = useToast();
  if (stored.list !== list) setStored({ list, ids: none, selecting: false });
  const current = stored.list === list ? stored : null;
  const ids = current?.ids ?? none;
  const value: Selection = {
    ids,
    count: ids.size,
    selecting: Boolean(current?.selecting) || ids.size > 0,
    toggle,
    setPage,
    start,
    clear,
    drop,
  };

  function apply(change: SelectionChange) {
    if (change.capped) toast(CAP_TEXT, { tone: "danger" });
    setStored({ list, ids: change.ids, selecting: true });
  }

  function toggle(id: string) {
    apply(toggleOne(ids, id));
  }

  function setPage(pageIds: string[], on: boolean) {
    apply(togglePage(ids, pageIds, on));
  }

  function start() {
    setStored({ list, ids, selecting: true });
  }

  function clear() {
    setStored({ list, ids: none, selecting: false });
  }

  function drop(done: string[]) {
    // From the latest state: a bulk request can answer after more clicks.
    setStored((last) => {
      const left = new Set(last.ids);
      for (const id of done) left.delete(id);
      return { ...last, ids: left, selecting: last.selecting && left.size > 0 };
    });
  }

  return <SelectionContext value={value}>{children}</SelectionContext>;
}
