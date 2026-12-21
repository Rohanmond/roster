import { createContext, useContext } from "react";

/** The bulk selection, owned by `SelectionProvider` on the contacts page. */
export interface Selection {
  ids: ReadonlySet<string>;
  count: number;
  /** Phones: checkboxes are showing (after Select, or while any is ticked). */
  selecting: boolean;
  toggle: (id: string) => void;
  /** The header checkbox: tick or untick the visible page. */
  setPage: (pageIds: string[], on: boolean) => void;
  /** Phones: Select shows the checkboxes. */
  start: () => void;
  /** Unticks everything and hides the phone checkboxes. */
  clear: () => void;
  /** Unticks just these, such as the contacts a bulk tag reached. */
  drop: (ids: string[]) => void;
}

const empty = new Set<string>();

export const SelectionContext = createContext<Selection>({
  ids: empty,
  count: 0,
  selecting: false,
  toggle: () => {},
  setPage: () => {},
  start: () => {},
  clear: () => {},
  drop: () => {},
});

/**
 * The one owner of the bulk selection (AGENTS.md, "State"). It carries across
 * pages, stops at 500, and empties when the search, filters or sort change.
 */
export function useSelection() {
  return useContext(SelectionContext);
}
