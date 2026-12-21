import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

/**
 * Whether an open form holds edits that are not saved, and who to ask before
 * leaving. It is module state, not context, because three unrelated places
 * need it: the route guard (a session that ends must not close the form), the
 * account menu (sign out asks first) and the form itself.
 */
let dirty = false;
let asker: ((go: () => void) => void) | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** True while some form holds unsaved edits. */
export function useUnsavedEdits(): boolean {
  return useSyncExternalStore(subscribe, () => dirty);
}

/**
 * Called by the form that owns the edits. `ask(go)` shows its "Discard
 * changes?" dialog and runs `go` if the person discards.
 */
export function useReportUnsavedEdits(
  hasEdits: boolean,
  ask: (go: () => void) => void,
) {
  const askFirst = useEffectEvent(ask);

  useEffect(() => {
    dirty = hasEdits;
    emit();
    return () => {
      dirty = false;
      emit();
    };
  }, [hasEdits]);

  useEffect(() => {
    asker = askFirst;
    return () => {
      asker = null;
    };
  }, []);
}

/** Runs `go` now, or after the person agrees to drop their unsaved edits. */
export function askBeforeLeaving(go: () => void) {
  if (dirty && asker) asker(go);
  else go();
}
