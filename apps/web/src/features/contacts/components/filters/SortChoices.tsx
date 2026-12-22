import type { ChangeEvent } from "react";
import {
  type ListState,
  sortLabel,
  type SortDir,
  type SortKey,
} from "@/features/contacts/utils/listQuery";

const ORDERS: { sort: SortKey; dir: SortDir }[] = [
  { sort: "created", dir: "desc" },
  { sort: "created", dir: "asc" },
  { sort: "name", dir: "asc" },
  { sort: "name", dir: "desc" },
];

/**
 * Phones have no column headers, so the filter panel offers the order as
 * radio choices (design spec, "Mobile").
 */
export function SortChoices({
  state,
  onChoose,
}: {
  state: ListState;
  onChoose: (sort: SortKey, dir: SortDir) => void;
}) {
  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const [sort, dir] = event.target.value.split("-") as [SortKey, SortDir];
    onChoose(sort, dir);
  }

  return (
    <fieldset className="flex flex-col py-2">
      <legend className="px-3 pt-2 pb-1 text-small font-medium tracking-wide text-text-muted uppercase">
        Sort
      </legend>
      {ORDERS.map(({ sort, dir }) => (
        <label
          key={`${sort}-${dir}`}
          className="flex min-h-11 items-center gap-2 px-3 hover:bg-state-hover"
        >
          <input
            type="radio"
            name="sort"
            className="size-4 accent-accent-default"
            value={`${sort}-${dir}`}
            checked={state.sort === sort && state.dir === dir}
            onChange={onChange}
          />
          {sortLabel(sort, dir)}
        </label>
      ))}
    </fieldset>
  );
}
