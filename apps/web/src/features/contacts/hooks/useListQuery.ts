import { useSearchParams } from "react-router";
import {
  type ListState,
  nextDir,
  parseListQuery,
  type SortDir,
  type SortKey,
  toSearchParams,
} from "../utils/listQuery";

/**
 * The list's state, read from the URL, and the ways to change it. Any
 * component calls this directly: the URL is shared state, so nothing is passed
 * down as props or callbacks, and there is no copy to fall out of step.
 * Every change is a navigation, so Back works and a link can be shared.
 */
export function useListQuery() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = parseListQuery(searchParams);

  /**
   * Any change except paging returns to page 1, so the cursor is dropped first
   * and only a page change puts one back. Changes are worked out from the URL
   * as it is when the navigation runs, so two quick clicks never lose one.
   * `replace` is for typing: an entry per keystroke would make Back useless.
   */
  function update(
    changes: (current: ListState) => Partial<ListState>,
    { replace = false } = {},
  ) {
    setSearchParams(
      (params) => {
        const current = parseListQuery(params);
        return toSearchParams({
          ...current,
          cursor: null,
          ...changes(current),
        });
      },
      { replace },
    );
  }

  return {
    state,
    setSearch: (q: string) =>
      update(() => ({ q: q.trim() }), { replace: true }),
    /** The same column flips direction. A new column starts at its natural direction. */
    toggleSort: (sort: SortKey) =>
      update((current) => ({
        sort,
        dir: nextDir(sort, current),
      })),
    /** For the mobile sort choices, which name both column and direction. */
    setSort: (sort: SortKey, dir: SortDir) => update(() => ({ sort, dir })),
    setTags: (tags: string[]) => update(() => ({ tags })),
    setCompany: (company: string) =>
      update(() => ({ company: company.trim() })),
    clearSearch: () => update(() => ({ q: "" })),
    clearFilters: () => update(() => ({ tags: [], company: "" })),
    goToPage: (cursor: string | null) => update(() => ({ cursor })),
    /** Back to page 1 without a history entry, for a cursor the API refused. */
    resetPage: () => update(() => ({}), { replace: true }),
  };
}
