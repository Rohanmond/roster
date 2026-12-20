import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { RoutePath } from "@/routePaths";
import { useSession, useSignOut } from "./session";

/** "Maya Patel" becomes "MP". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
}

/** The account button at the sidebar's foot, with a one-item menu: Sign out. */
export function AccountMenu() {
  const { data: user } = useSession();
  const signOut = useSignOut();
  const navigate = useNavigate();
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

  if (!user) return null;

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-state-hover"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        <span
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-state-selected text-small font-medium text-accent-fg"
          aria-hidden="true"
        >
          {initials(user.name)}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium">{user.name}</span>
          <span className="block truncate text-small text-text-muted">
            {user.email}
          </span>
        </span>
      </button>
      {/* `hidden`, not unmounted, so aria-controls always points at something. */}
      <div
        id={menuId}
        role="menu"
        hidden={!open}
        className="absolute top-full left-0 z-10 mt-1 w-full rounded-md border border-border-default bg-surface-raised p-1 shadow-md md:top-auto md:bottom-full md:mt-0 md:mb-1"
      >
        <button
          ref={firstItem}
          type="button"
          role="menuitem"
          disabled={signOut.isPending}
          className="flex min-h-11 w-full items-center rounded px-2 text-left hover:bg-state-hover md:min-h-8"
          onClick={async () => {
            setOpen(false);
            // Sign-out answers 204 even when the session is already gone, and
            // the cache is cleared either way, so leaving is always safe.
            await signOut.mutateAsync().catch(() => undefined);
            await navigate(RoutePath.signIn);
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
