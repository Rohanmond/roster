import { ListFilter } from "lucide-react";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useClickOutside } from "@/hooks/useClickOutside";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { CompanyField } from "./CompanyField";
import { SortChoices } from "./SortChoices";
import { TagField } from "./TagField";
import { filterCount } from "@/features/contacts/utils/listQuery";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";

/** Applies as you choose: each tick is one navigation, undoable from its chip. */
export function FilterMenu() {
  const { state, setTags, setCompany, setSort, clearFilters } = useListQuery();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const count = filterCount(state);
  const buttonLabel = count > 0 ? `Filter · ${count}` : "Filter";
  // On phones the button is an icon; a small count says filters are on.
  const mobileCount = count > 0 && (
    <span aria-hidden="true" className="text-small md:hidden">
      {count}
    </span>
  );

  useClickOutside(root, open, () => setOpen(false));

  function toggleOpen() {
    setOpen(!open);
  }

  function applyCompany(value: string) {
    if (value !== state.company) setCompany(value);
  }

  function focusTrigger() {
    trigger.current?.focus();
  }

  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    setOpen(false);
    focusTrigger();
  }

  return (
    <div ref={root} className="relative" onKeyDown={closeOnEscape}>
      <Button
        ref={trigger}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={buttonLabel}
        onClick={toggleOpen}
      >
        <ListFilter size={16} aria-hidden="true" />
        <span className="hidden md:inline">{buttonLabel}</span>
        {mobileCount}
      </Button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Filters"
          className="absolute right-0 z-20 mt-1 flex max-h-[min(34rem,calc(100dvh-9rem))] w-64 flex-col overflow-hidden rounded-lg border border-border-default bg-surface-raised shadow-md md:right-auto md:left-0"
        >
          {/* Only this part scrolls: Clear filters below always stays in the panel. */}
          <div className="flex min-h-0 flex-1 flex-col divide-y divide-border-subtle overflow-y-auto">
            {!desktop && <SortChoices state={state} onChoose={setSort} />}
            <TagField
              chosen={state.tags}
              onChange={setTags}
              onRetryFocus={focusTrigger}
            />

            <CompanyField
              key={state.company}
              company={state.company}
              onApply={applyCompany}
            />
          </div>

          {/* Always here, so the menu has the same shape with or without filters. */}
          <button
            type="button"
            disabled={count === 0}
            className="min-h-11 shrink-0 border-t border-border-subtle px-3 text-left font-medium text-text-fg hover:bg-state-pressed active:bg-border-default disabled:cursor-not-allowed disabled:text-text-faint disabled:hover:bg-transparent md:min-h-9"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
