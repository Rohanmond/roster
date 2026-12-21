import type { TagRef } from "@roster/shared";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { TagPill } from "./TagPill";

/** One visible pill per row, two per phone card. Details show every tag. */
export function TagSummary({
  tags,
  contactName,
  maxVisible = 1,
}: {
  tags: TagRef[];
  contactName: string;
  maxVisible?: number;
}) {
  if (!tags.length) return null;
  const rest = tags.slice(maxVisible);
  return (
    <span className="flex min-w-0 items-center gap-1">
      {tags.slice(0, maxVisible).map((tag) => (
        <TagPill key={tag.id} name={tag.name} compact />
      ))}
      {rest.length > 0 && <MoreTags tags={rest} contactName={contactName} />}
    </span>
  );
}

// The results pane scrolls. Render outside it and flip above the trigger near
// the bottom of the viewport. The padded edge bridges the hover gap.
function place(button: HTMLElement, tip: HTMLElement) {
  const rect = button.getBoundingClientRect();
  const margin = 8;
  const below = window.innerHeight - rect.bottom;
  const above = below < tip.offsetHeight + margin && rect.top > below;
  const center = rect.left + (rect.width - tip.offsetWidth) / 2;
  const rightLimit = window.innerWidth - tip.offsetWidth - margin;
  tip.style.left = Math.max(margin, Math.min(center, rightLimit)) + "px";
  tip.style.top = (above ? rect.top - tip.offsetHeight : rect.bottom) + "px";
}

function MoreTags({
  tags,
  contactName,
}: {
  tags: TagRef[];
  contactName: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<"hover" | "focus" | "pinned" | null>(null);
  const open = mode !== null;
  const label = tags.length === 1 ? "1 more tag" : tags.length + " more tags";

  useLayoutEffect(() => {
    const button = trigger.current;
    const tip = tooltip.current;
    if (!open || !button || !tip) return;
    place(button, tip);
    function dismiss(event: Event) {
      const target = event.target;
      if (
        target instanceof Node &&
        (tip?.contains(target) || button?.contains(target))
      )
        return;
      setMode(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMode(null);
      // Keep focus on the trigger while browsing a long list.
      const list = tip?.firstElementChild;
      if (
        document.activeElement !== button ||
        !list ||
        list.scrollHeight <= list.clientHeight
      )
        return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        list.scrollTop += event.key === "ArrowDown" ? 40 : -40;
      }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open, tags]);

  function enter(event: PointerEvent) {
    if (event.pointerType === "mouse" && !open) setMode("hover");
  }
  function leave() {
    if (mode === "hover") setMode(null);
  }
  function focus() {
    if (!open) setMode("focus");
  }
  function close() {
    setMode(null);
  }
  function toggle() {
    setMode(mode === "pinned" ? null : "pinned");
  }

  const tip = open && (
    <span
      ref={tooltip}
      role="tooltip"
      id={id}
      className="fixed z-50 w-max max-w-[min(14rem,90vw)] py-1"
    >
      <span className="flex max-h-[min(14rem,40dvh)] flex-col items-start gap-1.5 overflow-y-auto overscroll-contain rounded-lg border border-border-default bg-surface-raised p-2.5 shadow-md [&>*]:shrink-0">
        {tags.map((tag) => (
          <TagPill key={tag.id} name={tag.name} />
        ))}
      </span>
    </span>
  );

  return (
    <span
      className="relative inline-flex shrink-0"
      onPointerEnter={enter}
      onPointerLeave={leave}
    >
      <button
        type="button"
        ref={trigger}
        aria-label={label + " for " + contactName}
        aria-describedby={open ? id : undefined}
        className="inline-flex min-w-6 items-center justify-center rounded bg-state-hover px-1.5 text-small font-medium text-text-muted hover:bg-state-pressed hover:text-text-fg max-md:before:absolute max-md:before:top-1/2 max-md:before:left-1/2 max-md:before:min-w-full max-md:before:size-11 max-md:before:-translate-1/2"
        onFocus={focus}
        onBlur={close}
        onClick={toggle}
      >
        +{tags.length}
      </button>
      {tip && createPortal(tip, document.body)}
    </span>
  );
}
