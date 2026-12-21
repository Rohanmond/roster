import { CopyLinkButton } from "@/components/CopyLinkButton";
import { MobileNav } from "@/components/layout/MobileNav";
import { ContactsResults } from "@/features/contacts/ContactsResults";
import { FilterChips } from "@/features/contacts/FilterChips";
import { FilterMenu } from "@/features/contacts/FilterMenu";
import { OfflineBanner } from "@/features/contacts/OfflineBanner";
import { quickViewLinks } from "@/features/contacts/listQuery";
import { SearchBox } from "@/features/contacts/SearchBox";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";

/**
 * Layout only. Each piece reads the URL itself. The header, toolbar and chips
 * stay put; only the results scroll, and the pager stays at the foot. Under
 * 768 px the header gets a menu button, since there is no sidebar.
 */
export function ContactsPage() {
  const { state } = useListQuery();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  // A quick view's name when the filter is exactly that view, else "Contacts".
  const view =
    quickViewLinks(state).find((link) => link.active)?.label ?? "Contacts";

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-4">
        <div className="flex min-w-0 items-center gap-2 md:items-baseline">
          {!desktop && <MobileNav />}
          <p className="hidden text-page-title md:block">Contacts</p>
          <span aria-hidden="true" className="hidden text-text-faint md:inline">
            /
          </span>
          <h1 className="truncate text-page-title md:text-body md:font-normal md:text-text-muted">
            {view}
          </h1>
        </div>
        <CopyLinkButton />
      </header>
      <div className="flex min-h-13 shrink-0 items-start gap-2 px-4 py-2.5">
        <SearchBox />
        <FilterMenu />
      </div>
      <FilterChips />
      <OfflineBanner />
      <ContactsResults />
    </>
  );
}
