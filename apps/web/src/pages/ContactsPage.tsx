import { CopyLinkButton } from "@/components/CopyLinkButton";
import { MobileNav } from "@/components/layout/MobileNav";
import { ContactPanel } from "@/features/contacts/components/details/ContactPanel";
import { ContactsResults } from "@/features/contacts/components/list/ContactsResults";
import { FilterChips } from "@/features/contacts/components/filters/FilterChips";
import { ListToolbar } from "@/features/contacts/components/list/ListToolbar";
import { OfflineBanner } from "@/features/contacts/components/list/OfflineBanner";
import { quickViewLinks } from "@/features/contacts/utils/listQuery";
import { useTagsInUse } from "@/features/tags/hooks/useTags";
import { SelectionProvider } from "@/features/contacts/components/bulk/SelectionProvider";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";
import {
  useOpenContactId,
  useReturnFocusOnClose,
} from "@/features/contacts/hooks/useContact";
import type { PanelLayout } from "@/features/contacts/components/details/ContactPanel";
import {
  DESKTOP_QUERY,
  WIDE_QUERY,
  useMediaQuery,
} from "@/hooks/useMediaQuery";

/** From 1280 px beside the list, from 768 px over it, below that a full page (design spec). */
function panelLayoutFor(desktop: boolean, wide: boolean): PanelLayout {
  if (wide) return "side";
  return desktop ? "sheet" : "page";
}

/**
 * Layout only. Each piece reads the URL itself. The header, toolbar and chips
 * stay put; only the results scroll, and the pager stays at the foot. Under
 * 768 px the header gets a menu button, since there is no sidebar.
 */
export function ContactsPage() {
  const { state } = useListQuery();
  const { data: tags } = useTagsInUse();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const wide = useMediaQuery(WIDE_QUERY);
  const openId = useOpenContactId();
  useReturnFocusOnClose(openId);
  const panelLayout = panelLayoutFor(desktop, wide);
  // A sheet or a phone page covers the list. The list stays mounted, so its
  // scroll position survives, but it is inert: no focus, no screen reader.
  const covered = Boolean(openId) && panelLayout !== "side";
  // A tag view's name when the filter is exactly that view, else "Contacts".
  const view =
    quickViewLinks(
      state,
      tags?.map((tag) => tag.name),
    ).find((link) => link.active)?.label ?? "Contacts";

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <div inert={covered} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-4">
          <div className="flex min-w-0 items-center gap-2 md:items-baseline">
            {!desktop && <MobileNav />}
            <p className="hidden text-page-title md:block">Contacts</p>
            <span
              aria-hidden="true"
              className="hidden text-text-faint md:inline"
            >
              /
            </span>
            <h1 className="truncate text-page-title md:text-body md:font-normal md:text-text-muted">
              {view}
            </h1>
          </div>
          <CopyLinkButton />
        </header>
        <SelectionProvider>
          <ListToolbar />
          <FilterChips />
          <OfflineBanner />
          <ContactsResults />
        </SelectionProvider>
      </div>
      {openId && <ContactPanel id={openId} layout={panelLayout} />}
    </div>
  );
}
