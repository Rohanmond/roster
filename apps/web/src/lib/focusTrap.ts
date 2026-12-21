const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Moves Tab and Shift+Tab through `root`'s controls only, wrapping at the
 * ends, so focus never leaves a modal. Focus that is somehow outside comes
 * back in on the next Tab.
 */
export function trapTab(event: KeyboardEvent, root: HTMLElement) {
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const active = document.activeElement ?? document.body;
  const after = (el: HTMLElement) =>
    Boolean(
      active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  const before = items.filter((el) => el !== active && !after(el));
  const next = event.shiftKey
    ? (before.at(-1) ?? items.at(-1))
    : (items.find(after) ?? items[0]);
  if (!next) return;
  event.preventDefault();
  next.focus();
}
