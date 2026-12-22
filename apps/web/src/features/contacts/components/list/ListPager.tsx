import { type ContactListPage, PAGE_SIZE } from "@roster/shared";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatTotal } from "@/features/contacts/utils/format";
import { useCursorHistory } from "@/features/contacts/hooks/useCursorHistory";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";
import { usePrefetchNextPage } from "@/features/contacts/hooks/useContactsList";

/**
 * The foot of the list: "50 per page · 5,000 contacts", then Previous / Next.
 * The API pages forward only (cursors).
 *
 * While a new search, filter or page loads, `page` is the old one, still on
 * screen. Its cursor belongs to the old filters, so `pending` turns both
 * buttons and the prefetch off until the new page arrives: a Next clicked in
 * that gap would send the old cursor with the new filters and get a 400.
 */
export function ListPager({
  page,
  pending,
}: {
  page: ContactListPage;
  pending: boolean;
}) {
  const { state, goToPage } = useListQuery();
  const { previous, rememberNext } = useCursorHistory(state);
  const nextCursor = pending ? null : page.nextCursor;
  const prefetchNext = usePrefetchNextPage(state, nextCursor);

  const summary = `${PAGE_SIZE} per page · ${formatTotal(page.total)}`;
  // On a shared link to a later page there is no "before", only the start.
  const previousLabel = previous.kind === "first" ? "First page" : "Previous";

  function onPrevious() {
    goToPage(previous.kind === "back" ? previous.cursor : null);
  }
  function onNext() {
    if (!nextCursor) return;
    rememberNext(nextCursor);
    goToPage(nextCursor);
  }

  return (
    <nav
      aria-label="Pages"
      className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-t border-border-subtle px-4 py-2 md:py-0"
    >
      <p className="hidden text-text-muted md:block">{summary}</p>
      <div className="flex flex-1 gap-2 md:flex-none">
        <Button
          className="flex-1 md:flex-none"
          disabled={pending || previous.kind === "none"}
          onClick={onPrevious}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {previousLabel}
        </Button>
        <Button
          className="flex-1 md:flex-none"
          disabled={!nextCursor}
          onClick={onNext}
          onPointerEnter={prefetchNext}
          onFocus={prefetchNext}
        >
          Next
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
