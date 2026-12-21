import { type KeyboardEvent, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { trapTab } from "@/lib/focusTrap";

/**
 * "Discard changes?" The safe choice, Keep editing, has focus. Esc keeps
 * editing too. The sheet behind listens for Tab and Esc on the document, so
 * this stops those keys before they get there. Focus goes back to where it
 * was when the dialog closes.
 */
export function DiscardDialog({
  changed,
  name,
  onKeep,
  onDiscard,
}: {
  /** The changed fields, such as "Company and Email". */
  changed: string;
  name: string;
  onKeep: () => void;
  onDiscard: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const before = document.activeElement;
    keep.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      event.nativeEvent.stopPropagation();
      onKeep();
    }
    if (event.key === "Tab" && root.current) {
      event.nativeEvent.stopPropagation();
      trapTab(event.nativeEvent, root.current);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4"
      onKeyDown={onKeyDown}
    >
      <div
        ref={root}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="discard-title"
        aria-describedby="discard-text"
        className="flex w-full max-w-sm flex-col gap-3 rounded-lg border border-border-default bg-surface-raised p-5 shadow-lg"
      >
        <h2 id="discard-title" className="text-lg font-semibold">
          Discard changes?
        </h2>
        <p id="discard-text" className="text-text-muted wrap-anywhere">
          You changed {changed} on {name}. Leaving now loses those edits.
        </p>
        <div className="flex justify-end gap-2">
          <Button ref={keep} onClick={onKeep}>
            Keep editing
          </Button>
          <Button variant="danger" onClick={onDiscard}>
            Discard
          </Button>
        </div>
      </div>
    </div>
  );
}
