import { X } from "lucide-react";
import { useMemo } from "react";
import { useTags } from "@/features/tags/hooks/useTags";
import { filterCount, QUICK_VIEW_TAGS } from "@/features/contacts/utils/listQuery";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";

interface ChipParts {
  key: string;
  field: string;
  value: string;
  onRemove: () => void;
}

/** One segment of a chip, divided from the next by a thin line. */
const segment = "flex items-center px-2";

/**
 * The Figma filter chip: "Tag | is | VIP | ×" in bordered segments. Screen
 * readers get the same thing as one sentence, "Tag is VIP or Lead".
 */
function Chip({ field, value, onRemove }: Omit<ChipParts, "key">) {
  const sentence = `${field} is ${value}`;
  return (
    <li className="flex min-h-7 min-w-0 max-w-full items-stretch divide-x divide-border-default rounded-md border border-border-default bg-surface-default text-small">
      <span className="sr-only">{sentence}</span>
      <span aria-hidden="true" className={`${segment} text-text-muted`}>
        {field}
      </span>
      <span aria-hidden="true" className={`${segment} text-text-muted`}>
        is
      </span>
      <span aria-hidden="true" className={`${segment} min-w-0 py-1 font-medium wrap-anywhere`}>
        {value}
      </span>
      <button
        type="button"
        aria-label={`Remove filter: ${sentence}`}
        onClick={onRemove}
        className="flex w-7 shrink-0 items-center justify-center rounded-r-md text-text-muted hover:bg-state-pressed hover:text-text-fg"
      >
        <X size={12} aria-hidden="true" />
      </button>
    </li>
  );
}

/** The active filters as chips, each removable, then "Clear filters". */
export function FilterChips() {
  const { state, setTags, setCompany, clearFilters } = useListQuery();
  const { data: tags } = useTags();
  const tagNames = useMemo(() => {
    // Quick views give us the spelling even before the workspace tags load.
    const names = new Map<string, string>();
    for (const tag of QUICK_VIEW_TAGS) names.set(tag.toLowerCase(), tag);
    for (const { name } of tags ?? []) names.set(name.toLowerCase(), name);
    return names;
  }, [tags]);
  const count = filterCount(state);
  if (count === 0) return null;

  const chips: ChipParts[] = [];
  if (state.tags.length > 0) {
    chips.push({
      key: "tags",
      field: "Tag",
      value: state.tags
        .map((tag) => tagNames.get(tag.toLowerCase()) ?? tag)
        .join(" or "),
      onRemove: () => setTags([]),
    });
  }
  if (state.company) {
    chips.push({
      key: "company",
      field: "Company",
      value: state.company,
      onRemove: () => setCompany(""),
    });
  }

  return (
    <ul
      aria-label="Active filters"
      className="flex shrink-0 flex-wrap items-center gap-2 px-4 pb-2.5"
    >
      {chips.map((chip) => (
        <Chip
          key={chip.key}
          field={chip.field}
          value={chip.value}
          onRemove={chip.onRemove}
        />
      ))}
      <li>
        <button
          type="button"
          className="h-7 rounded-md px-2 text-small font-medium hover:bg-state-pressed"
          onClick={clearFilters}
        >
          Clear filters
        </button>
      </li>
    </ul>
  );
}
