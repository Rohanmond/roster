import { Outlet } from "react-router";
import { AccountMenu } from "@/features/auth/AccountMenu";

/**
 * From 768 px up: a 232 px sidebar with the account menu at its foot.
 * Below that, the same element becomes a top bar. The drawer comes in a later PR.
 */
export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="flex shrink-0 items-center border-b border-border-subtle bg-surface-subtle md:w-58 md:flex-col md:items-stretch md:border-r md:border-b-0">
        <p className="flex h-14 items-center px-4 font-serif text-2xl">
          Roster
        </p>
        {/* Quick views go here with the contact list. */}
        <div className="hidden flex-1 md:block" />
        <div className="ml-auto w-56 p-2 md:ml-0 md:w-auto md:border-t md:border-border-subtle">
          <AccountMenu />
        </div>
      </aside>

      <main className="min-w-0 flex-1 bg-surface-default">
        <Outlet />
      </main>
    </div>
  );
}
