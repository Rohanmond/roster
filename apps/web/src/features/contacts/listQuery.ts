/**
 * The list's URL state: plain functions with no React in them. The URL is
 * the only source of truth for search, filters, sort and page.
 */

export type SortKey = "created" | "name";
export type SortDir = "asc" | "desc";

/** The list's state, read from and written to the URL. */
export interface ListState {
  /** The search as typed, trimmed. "" when there is none. */
  q: string;
  tags: string[];
  company: string;
  sort: SortKey;
  dir: SortDir;
  cursor: string | null;
}

/** What `GET /contacts` receives. A search under 2 characters is not sent. */
export interface ListParams {
  q?: string;
  tag: string[];
  company?: string;
  sort: SortKey;
  dir: SortDir;
  cursor?: string;
}

export interface QuickViewLink {
  label: string;
  /** The link's query string, such as "?tag=VIP". */
  search: string;
  /** Only when the tag filter is exactly this view's tag. */
  active: boolean;
  /** The view's tag. None for "All contacts". */
  tag?: string;
}

/** The API refuses a shorter search, so the app never sends one. */
export const SEARCH_MIN = 2;

/** Quick views are one-click tag filters. `tag` is the name the seed creates. */
export const QUICK_VIEWS = [
  { label: "Leads", tag: "Lead" },
  { label: "Customers", tag: "Customer" },
  { label: "Prospects", tag: "Prospect" },
  { label: "VIP", tag: "VIP" },
] as const;

/** "All contacts": clears the tag filter and keeps the rest. */
export function allContactsLink(state: ListState): QuickViewLink {
  return {
    label: "All contacts",
    search: withTags(state, []),
    active: state.tags.length === 0,
  };
}

/** Newest first, and A–Z: the natural direction for each sort. */
export function defaultDir(sort: SortKey): SortDir {
  return sort === "created" ? "desc" : "asc";
}

/** How many filters are set. Search and sort are not filters. */
export function filterCount(state: ListState): number {
  return state.tags.length + (state.company ? 1 : 0);
}

/**
 * Everything that picks *which* list, but not which page of it. Two URLs with
 * the same key are pages of one list, so they share one cursor history.
 */
export function listKey(state: ListState): string {
  const { q, tag, company, sort, dir } = toApiParams(state);
  return JSON.stringify({ q, company, sort, dir, tag: [...tag].sort() });
}

/**
 * What a click on a column header does: the same column flips direction, a new
 * column starts at its natural direction.
 */
export function nextDir(sort: SortKey, current: ListState): SortDir {
  if (sort !== current.sort) return defaultDir(sort);
  return current.dir === "asc" ? "desc" : "asc";
}

/**
 * The "no results" sentence from the design spec's copy table, or null when
 * nothing narrows the list: then an empty list means an empty database.
 */
export function noResultsMessage(state: ListState): string | null {
  const count = filterCount(state);
  const search = state.q.length >= SEARCH_MIN ? `“${state.q}”` : "";
  if (!search && count === 0) return null;
  const filters = count === 1 ? "1 filter" : `${count} filters`;
  if (search && count > 0)
    return `No contacts match ${search} with ${filters}.`;
  if (search) return `No contacts match ${search}.`;
  return `No contacts match ${filters}.`;
}

/** `?q=a&q=b` is legal in a URL. Take the first, trimmed. */
function first(params: URLSearchParams, key: string): string {
  return (params.get(key) ?? "").trim();
}

/** Every value of a repeated param, trimmed, without empty ones. */
function all(params: URLSearchParams, key: string): string[] {
  return params
    .getAll(key)
    .map((value) => value.trim())
    .filter(Boolean);
}

/** Anything odd in the URL falls back to the default, so a bad link still opens. */
export function parseListQuery(params: URLSearchParams): ListState {
  const sort: SortKey = first(params, "sort") === "name" ? "name" : "created";
  const dirText = first(params, "dir");
  const dir: SortDir =
    dirText === "asc" || dirText === "desc" ? dirText : defaultDir(sort);
  return {
    q: first(params, "q"),
    tags: [...new Set(all(params, "tag"))],
    company: first(params, "company"),
    sort,
    dir,
    cursor: first(params, "cursor") || null,
  };
}

/** Every sidebar link in order: "All contacts", then the tag views. */
export function quickViewLinks(
  state: ListState,
  tagNames: readonly string[] = [],
): QuickViewLink[] {
  return [allContactsLink(state), ...tagViewLinks(state, tagNames)];
}

const LABELS: Record<`${SortKey}-${SortDir}`, string> = {
  "created-desc": "Newest first",
  "created-asc": "Oldest first",
  "name-asc": "Name A–Z",
  "name-desc": "Name Z–A",
};

/** The order in words, for the mobile summary line and the sort choices. */
export function sortLabel(sort: SortKey, dir: SortDir): string {
  return LABELS[`${sort}-${dir}`];
}

/** The API matches tag names without regard to case, so the UI does too: `?tag=vip` is the VIP tag. */
export function sameTag(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** A–Z by tag name, ignoring letter case: the order the API gives the tag list (`ORDER BY lower(name)`). */
function byTagName(a: { tag: string }, b: { tag: string }): number {
  return a.tag.localeCompare(b.tag, undefined, { sensitivity: "base" });
}

/**
 * One link per quick view and one per other workspace tag (by its saved
 * name), so a tag made from the panel or the bulk bar shows up too. All of
 * them sort A–Z by tag name, the same order as the Filter menu, while the
 * quick views keep their plural labels. Each sets the tag filter to exactly
 * its tag. A name that matches a quick view in any letter case is not listed
 * twice.
 */
export function tagViewLinks(
  state: ListState,
  tagNames: readonly string[] = [],
): QuickViewLink[] {
  const builtIn: { label: string; tag: string }[] = [...QUICK_VIEWS];
  const others = tagNames
    .filter((name) => !QUICK_VIEWS.some((view) => sameTag(view.tag, name)))
    .map((name) => ({ label: name, tag: name }));
  return [...builtIn, ...others].sort(byTagName).map((view) => ({
    label: view.label,
    tag: view.tag,
    search: withTags(state, [view.tag]),
    active: state.tags.length === 1 && sameTag(state.tags[0] ?? "", view.tag),
  }));
}

/** What `GET /contacts` receives for this URL state. */
export function toApiParams(state: ListState): ListParams {
  return {
    ...(state.q.length >= SEARCH_MIN ? { q: state.q } : {}),
    tag: state.tags,
    ...(state.company ? { company: state.company } : {}),
    sort: state.sort,
    dir: state.dir,
    ...(state.cursor ? { cursor: state.cursor } : {}),
  };
}

/** The URL state as a `search` string for a link: "?tag=VIP", or "" for the plain list. */
export function toSearch(state: ListState): string {
  const text = toSearchParams(state).toString();
  return text ? `?${text}` : "";
}

/** Writes only what differs from the default, so a plain list has a plain URL. */
export function toSearchParams(state: ListState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  for (const tag of state.tags) params.append("tag", tag);
  if (state.company) params.set("company", state.company);
  if (state.sort !== "created") params.set("sort", state.sort);
  if (state.dir !== defaultDir(state.sort)) params.set("dir", state.dir);
  if (state.cursor) params.set("cursor", state.cursor);
  return params;
}

/** The same list with other tags, back at page 1, as a link's `search`. */
export function withTags(state: ListState, tags: string[]): string {
  return toSearch({ ...state, tags, cursor: null });
}
