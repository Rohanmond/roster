import { Search } from "lucide-react";
import { useEffect, useEffectEvent } from "react";
import { RequestError } from "@/api/client";
import { EmptyState } from "@/components/ui/EmptyState";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { BulkTagBar } from "../bulk/BulkTagBar";
import { ContactCards } from "./ContactCards";
import { ContactsTable } from "./ContactsTable";
import { ListPager } from "./ListPager";
import { LoadFailed } from "./LoadFailed";
import { NoContacts } from "./NoContacts";
import { ResultsFrame } from "./ResultsFrame";
import { MobileSummary } from "./MobileSummary";
import { toApiParams, toSearchParams } from "@/features/contacts/utils/listQuery";
import { useContacts } from "@/features/contacts/hooks/useContactsList";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";
import { useSelection } from "@/features/contacts/hooks/useSelection";

/**
 * The list below the toolbar, in exactly one of four states, each an early
 * return: first load (skeleton rows), failed, empty or no results, or rows
 * with the pager. Rows are a table from 768 px up and cards below.
 */
export function ContactsResults() {
  const list = useListQuery();
  const { state } = list;
  const query = useContacts(toApiParams(state));
  const resetPage = useEffectEvent(list.resetPage);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const selection = useSelection();
  const { data: page, error } = query;
  const requestError = error instanceof RequestError ? error : undefined;

  const staleCursor = Boolean(requestError?.fieldErrors["cursor"]);
  // Old rows stay on screen, dimmed, while the next page or search loads.
  // Only then: a background refetch (window focus, after a save) changes
  // nothing the user asked for, so it does not dim the rows.
  const refreshing = query.isPlaceholderData;
  const dim = refreshing ? "opacity-60" : "";
  const fade = `transition-opacity duration-150 motion-reduce:transition-none ${dim}`;
  // A table from 768 px up, cards below (design spec, "Desktop layout").
  const List = desktop ? ContactsTable : ContactCards;
  // On phones the bulk button sits above the pager while any is ticked, so
  // the selection can still grow across pages. It stays when a refresh empties
  // the list, because its open dialog may still have a failure to show.
  const bulkFooter = !desktop && selection.count > 0;
  const hasPager = page && (page.items.length > 0 || state.cursor);
  const footer = (
    <>
      {bulkFooter && <BulkTagBar layout="footer" />}
      {hasPager && <ListPager page={page} pending={refreshing} />}
    </>
  );
  // Any new page, search, filter or sort starts at the top of the results.
  const scrollKey = toSearchParams(state).toString();

  // A cursor made for other filters gets a 400 on `cursor`: back to page 1.
  // Navigating is a side effect, so it runs after render, once per refusal.
  useEffect(() => {
    if (staleCursor) resetPage();
  }, [staleCursor]);

  function retry() {
    void query.refetch();
  }

  if (!page) {
    // A failed refresh keeps the old rows; only a failure with nothing to show says so.
    if (query.isError) {
      return (
        <ResultsFrame refreshing={false}>
          <LoadFailed
            reason={requestError?.message}
            requestId={requestError?.requestId}
            onRetry={retry}
          />
        </ResultsFrame>
      );
    }
    return (
      <ResultsFrame refreshing={false}>
        <List items={[]} loading />
      </ResultsFrame>
    );
  }

  if (page.items.length === 0) {
    // Editing the last match can empty a later page. Its cursor still
    // gives the pager a way back without dropping filters or selection.
    return (
      <ResultsFrame
        refreshing={refreshing}
        scrollKey={scrollKey}
        footer={footer}
      >
        {bulkFooter && <MobileSummary page={page} state={state} />}
        {desktop && <ContactsTable items={[]} loading={false} />}
        {state.cursor ? (
          <EmptyState
            role="status"
            icon={<Search size={18} />}
            title="No contacts on this page"
            description="Go back a page to see earlier results."
          />
        ) : (
          <NoContacts />
        )}
      </ResultsFrame>
    );
  }

  return (
    <ResultsFrame refreshing={refreshing} scrollKey={scrollKey} footer={footer}>
      <div className={fade}>
        {!desktop && <MobileSummary page={page} state={state} />}
        {/* While the old rows wait for new ones they can't be ticked: a
            tick would land on a contact that is about to leave the page. */}
        <List items={page.items} loading={false} selectable={!refreshing} />
      </div>
    </ResultsFrame>
  );
}
