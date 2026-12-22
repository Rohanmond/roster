import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { filterCount, noResultsMessage } from "@/features/contacts/utils/listQuery";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";

/** Small outlined buttons, as in the Figma no-results state. */
const smallButton = "md:min-h-7 text-small";

/** Empty: either nothing matches, or the database itself is empty. */
export function NoContacts() {
  const { state, clearSearch, clearFilters } = useListQuery();
  const message = noResultsMessage(state);
  const clearSearchButton = state.q && (
    <Button className={smallButton} onClick={clearSearch}>
      Clear search
    </Button>
  );
  const clearFiltersButton = filterCount(state) > 0 && (
    <Button className={smallButton} onClick={clearFilters}>
      Clear filters
    </Button>
  );

  if (!message) {
    return (
      <EmptyState
        role="status"
        title="No contacts yet"
        titleVariant="display"
        description="Run the seed script to load sample contacts."
      />
    );
  }
  return (
    <EmptyState
      role="status"
      icon={<Search size={18} />}
      title={message}
      description="Try a different spelling, or clear filters."
      actions={
        <>
          {clearSearchButton}
          {clearFiltersButton}
        </>
      }
    />
  );
}
