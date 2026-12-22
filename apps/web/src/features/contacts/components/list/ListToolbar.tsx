import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { BulkTagBar } from "../bulk/BulkTagBar";
import { FilterMenu } from "../filters/FilterMenu";
import { SearchBox } from "../filters/SearchBox";
import { useSelection } from "@/features/contacts/hooks/useSelection";

/**
 * Search and Filter, or, from 768 px while contacts are selected, the bulk
 * bar in the same place (design spec, "Selection and bulk tagging"). Phones
 * keep the search and show the bulk button at the foot instead.
 */
export function ListToolbar() {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const { count } = useSelection();

  if (desktop && count > 0) return <BulkTagBar layout="toolbar" />;

  return (
    <div className="flex min-h-13 shrink-0 items-start gap-2 px-4 py-2.5">
      <SearchBox />
      <FilterMenu />
    </div>
  );
}
