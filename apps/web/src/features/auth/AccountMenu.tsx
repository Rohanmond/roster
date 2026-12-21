import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { askBeforeLeaving } from "@/hooks/useUnsavedEdits";
import { initials } from "@/lib/initials";
import { avatarTone } from "@/lib/tones";
import { useSession, useSignOut } from "./hooks/useSession";

/**
 * The account button at the foot of the sidebar (and of the phone drawer),
 * with a one-item menu: Sign out. The button sits at the bottom of the screen
 * on every width, so the menu always opens upward; opening down put Sign out
 * below the fold on a phone.
 */
export function AccountMenu() {
  const { data: user } = useSession();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);

  // While open: focus moves into the menu (the ARIA menu pattern), and a click
  // outside closes it. Both touch the DOM, so they live in an effect.
  useEffect(() => {
    if (!open) return;
    firstItem.current?.focus();
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    setOpen(false);
    trigger.current?.focus();
  }

  function toggleOpen() {
    setOpen(!open);
  }

  function signOutNow() {
    setOpen(false);
    // The session becomes null either way, and RequireAuth then sends the
    // user to sign-in.
    // With unsaved edits open, the form asks first.
    askBeforeLeaving(() => signOut.mutate());
  }

  if (!user) return null;

  return (
    <div ref={root} className="relative" onKeyDown={closeOnEscape}>
      <button
        ref={trigger}
        type="button"
        className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-state-hover"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={toggleOpen}
      >
        <Avatar initials={initials(user.name)} tone={avatarTone(user.id)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{user.name}</span>
          <span className="block truncate text-small text-text-muted">
            {user.email}
          </span>
        </span>
        <ChevronsUpDown
          size={16}
          aria-hidden="true"
          className="text-text-muted"
        />
      </button>
      {/* `hidden`, not unmounted, so aria-controls always points at something. */}
      <div
        id={menuId}
        role="menu"
        hidden={!open}
        className="absolute bottom-full left-0 z-10 mb-1 w-full rounded-md border border-border-default bg-surface-raised p-1 shadow-md"
      >
        <button
          ref={firstItem}
          type="button"
          role="menuitem"
          disabled={signOut.isPending}
          className="flex min-h-11 w-full items-center rounded px-2 text-left hover:bg-state-hover md:min-h-8"
          onClick={signOutNow}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
