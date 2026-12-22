import { Diamond, Menu, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useState } from "react";
import { useLocation } from "react-router";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { AccountMenu } from "@/features/auth/components/AccountMenu";
import { QuickViews } from "@/features/contacts/components/filters/QuickViews";

/**
 * Under 768 px: a menu button that opens the sidebar's links in a drawer from
 * the left, with the account menu at its foot. Following a link closes it.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const { search } = useLocation();
  const [lastSearch, setLastSearch] = useState(search);
  const drawerId = useId();

  // A quick view was followed: the address changed, so close the drawer.
  if (search !== lastSearch) {
    setLastSearch(search);
    setOpen(false);
  }

  // The page behind must not scroll while the drawer covers it.
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  function openDrawer() {
    setOpen(true);
  }

  function closeDrawer() {
    setOpen(false);
  }

  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls={drawerId}
        className="-ml-2 flex size-11 items-center justify-center rounded-md hover:bg-state-hover"
        onClick={openDrawer}
      >
        <Menu size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className="fixed inset-0 z-30" onKeyDown={closeOnEscape}>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/30"
            onClick={closeDrawer}
          />
          <nav
            id={drawerId}
            aria-label="Quick views"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface-subtle shadow-md"
          >
            <div className="flex h-14 items-center justify-between px-4">
              <p className="flex items-center gap-2 font-serif text-xl">
                <Diamond
                  size={12}
                  aria-hidden="true"
                  className="fill-current"
                />
                Roster
              </p>
              <button
                type="button"
                aria-label="Close menu"
                autoFocus
                className="-mr-2 flex size-11 items-center justify-center rounded-md hover:bg-state-hover"
                onClick={closeDrawer}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2">
              <QuickViews />
            </div>
            <div className="flex flex-col gap-2 border-t border-border-subtle p-2">
              <ThemeSwitch />
              <AccountMenu />
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
