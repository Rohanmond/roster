import { listKey, type ListState } from "../utils/listQuery";

const PREFIX = "roster.pages:";
/** Page 1 has no cursor. It is stored as "" so the list is plain strings. */
const FIRST = "";

export type PreviousPage =
  | { kind: "none" } // on page 1: Previous is disabled
  | { kind: "back"; cursor: string | null } // the page before, from this tab's history
  | { kind: "first" }; // a shared link to a later page: offer "First page"

function read(storageKey: string): string[] {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(storageKey) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

/** Private browsing or a blocked-storage policy can make this throw: paging still works, Previous just offers "First page". */
function write(storageKey: string, trail: string[]) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(trail));
  } catch {
    // Nothing to remember it in; Next must still go on.
  }
}

/**
 * The API pages forward only, so the app remembers the cursors it has visited.
 * They live in sessionStorage, keyed by the list (search, filters and sort), so
 * Previous is still right after a refresh or after browser Back.
 *
 * No React state: the answer only changes when the URL does, and a URL change
 * re-renders the page, which reads it again here.
 */
export function useCursorHistory(state: ListState) {
  const storageKey = PREFIX + listKey(state);
  const here = state.cursor;

  /** Call before going to the next page: records the step from here to there. */
  function rememberNext(nextCursor: string) {
    const visited = read(storageKey);
    const at = visited.indexOf(here ?? FIRST);
    // Anything after this page belongs to an earlier walk through the list.
    const trail = at === -1 ? [here ?? FIRST] : visited.slice(0, at + 1);
    write(storageKey, [...trail, nextCursor]);
  }

  function previousPage(): PreviousPage {
    if (!here) return { kind: "none" };
    const visited = read(storageKey);
    const at = visited.indexOf(here);
    if (at <= 0) return { kind: "first" };
    const before = visited[at - 1];
    return { kind: "back", cursor: before ? before : null };
  }

  return { previous: previousPage(), rememberNext };
}
