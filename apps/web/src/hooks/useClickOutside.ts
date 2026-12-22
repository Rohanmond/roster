import { type RefObject, useEffect, useEffectEvent } from "react";

/** Listen only while the menu is open. The caller owns keyboard focus. */
export function useClickOutside(
  root: RefObject<HTMLElement | null>,
  open: boolean,
  onOutside: () => void,
) {
  const dismiss = useEffectEvent(onOutside);
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const element = root.current;
      if (!element || !(event.target instanceof Node)) return;
      if (!element.contains(event.target)) dismiss();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, root]);
}
