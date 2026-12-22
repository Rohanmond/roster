import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { SortKey } from "@/features/contacts/utils/listQuery";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";
import { headCell } from "./tableCells";

/** A column that sorts. It reads and writes the sort in the URL itself. */
export function SortHeader({
  column,
  label,
  className = "",
}: {
  column: SortKey;
  label: string;
  className?: string;
}) {
  const { state, toggleSort } = useListQuery();
  const active = state.sort === column;
  const ascending = state.dir === "asc";
  const direction = ascending ? "ascending" : "descending";
  const ActiveArrow = ascending ? ArrowUp : ArrowDown;
  const Arrow = active ? ActiveArrow : ArrowUpDown;
  const arrowColor = active ? "text-text-fg" : "text-text-faint";
  // The sorted column's name is darker, as in the Figma table header.
  const labelColor = active ? "text-text-fg" : "";

  function sortByThis() {
    toggleSort(column);
  }

  return (
    // Only the active column carries aria-sort, as the ARIA pattern asks.
    <th
      scope="col"
      className={`${headCell} ${className}`}
      aria-sort={active ? direction : undefined}
    >
      <button
        type="button"
        className={`inline-flex items-center gap-1 font-medium hover:text-text-fg ${labelColor}`}
        onClick={sortByThis}
      >
        {label}
        <Arrow size={12} aria-hidden="true" className={arrowColor} />
      </button>
    </th>
  );
}
