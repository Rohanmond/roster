import { type ReactNode, useState } from "react";
import { useToast } from "@/hooks/useToast";
import { listKey } from "./listQuery";
import { type Selection, SelectionContext } from "./hooks/useSelection";
import { useListQuery } from "./hooks/useListQuery";
import {
  SELECTION_MAX,
  type SelectionChange,
  toggleOne,
  togglePage,
} from "./selection";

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
 * list they were made on; when the search, filters or sort change, that list
 * no longer matches and the selection reads as empty, with no effect needed.
 * Moving between pages keeps the same list, so the ticks carry over.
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

  return <SelectionContext value={value}>{children}</SelectionContext>;
}
