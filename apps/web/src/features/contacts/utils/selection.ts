/**
 * Bulk selection rules: plain functions with no React in them. The design
 * spec caps a selection at 500, the most the bulk endpoint takes.
 */
export const SELECTION_MAX = 500;

export interface SelectionChange {
  ids: ReadonlySet<string>;
  /** Some contacts were left out because the cap was reached. */
  capped: boolean;
}

/** Ticks or unticks one contact. Ticking past the cap changes nothing. */
export function toggleOne(
  ids: ReadonlySet<string>,
  id: string,
  max = SELECTION_MAX,
): SelectionChange {
  const next = new Set(ids);
  if (next.has(id)) {
    next.delete(id);
    return { ids: next, capped: false };
  }
  if (next.size >= max) return { ids, capped: true };
  next.add(id);
  return { ids: next, capped: false };
}

/**
 * The header checkbox: ticks every contact on the page, in page order, until
 * the cap, or unticks them all. Contacts ticked on other pages stay ticked.
 */
export function togglePage(
  ids: ReadonlySet<string>,
  pageIds: string[],
  on: boolean,
  max = SELECTION_MAX,
): SelectionChange {
  const next = new Set(ids);
  if (!on) {
    for (const id of pageIds) next.delete(id);
    return { ids: next, capped: false };
  }
  let capped = false;
  for (const id of pageIds) {
    if (next.has(id)) continue;
    if (next.size >= max) {
      capped = true;
      break;
    }
    next.add(id);
  }
  return { ids: next, capped };
}

/** How much of the page is ticked, for the header checkbox. */
export function pageTicked(
  ids: ReadonlySet<string>,
  pageIds: string[],
): "none" | "some" | "all" {
  const ticked = pageIds.filter((id) => ids.has(id)).length;
  if (ticked === 0) return "none";
  return ticked === pageIds.length ? "all" : "some";
}

/** "10 contacts selected", or "1 contact selected". */
export function selectedText(count: number): string {
  return count === 1 ? "1 contact selected" : `${count} contacts selected`;
}
