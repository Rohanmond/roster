import { Diamond } from "lucide-react";
import { Suspense } from "react";
import { Outlet } from "react-router";
import { ToastProvider } from "@/components/ui/Toast";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { AccountMenu } from "@/features/auth/components/AccountMenu";
import { QuickViews } from "@/features/contacts/components/filters/QuickViews";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";

/**
 * The app fills the window and never scrolls as a whole. From 768 px up the
 * 232 px sidebar stands still at full height, with the theme switch and the
 * account menu at its foot, and each page scrolls only its own content area.
 * Below 768 px there is no sidebar: the page's menu button opens the same
 * links in a drawer.
 */
export function AppShell() {
  const desktop = useMediaQuery(DESKTOP_QUERY);

  return (
    <ToastProvider>
      <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
        {desktop && (
          <aside className="flex w-58 shrink-0 flex-col border-r border-border-subtle bg-surface-subtle">
            <p className="flex h-14 items-center gap-2 px-4 font-serif text-xl">
              <Diamond size={12} aria-hidden="true" className="fill-current" />
              Roster
            </p>
            <nav
              aria-label="Quick views"
              className="min-h-0 flex-1 overflow-y-auto px-2"
            >
              <QuickViews />
            </nav>
            <div className="flex flex-col gap-2 border-t border-border-subtle p-2">
              <ThemeSwitch />
              <AccountMenu />
            </div>
          </aside>
        )}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface-default">
          {/* A page chunk loading here keeps the sidebar on screen. */}
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </ToastProvider>
  );
}
