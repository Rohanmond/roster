import { ListFilter } from "lucide-react";
import {
  type ChangeEvent,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/Button";
import { TagDot } from "@/features/tags/components/TagDot";
import { useTags } from "@/features/tags/hooks/useTags";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { CompanyField } from "./CompanyField";
import { SortChoices } from "./SortChoices";
import { sectionLabel } from "./panelClasses";
import { filterCount, sameTag } from "@/features/contacts/utils/listQuery";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";

/** Applies as you choose: each tick is one navigation, undoable from its chip. */
export function FilterMenu() {
  const { state, setTags, setCompany, setSort, clearFilters } = useListQuery();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const { data: allTags = [] } = useTags();
  const [open, setOpen] = useState(false);
  // A tag can lose its last contact while selected. Keep its checkbox until cleared.
  const selected = (name: string) => state.tags.some((t) => sameTag(t, name));
  const visibleTags = open
    ? allTags.filter((tag) => !tag.unused || selected(tag.name))
    : [];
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

  // A click anywhere outside closes the panel. Listening on the document is a
  // side effect with a cleanup, so it lives in an effect, only while open.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function toggleOpen() {
    setOpen(!open);
  }

  /** Each box carries its tag name as its value. */
  function onTagChange(event: ChangeEvent<HTMLInputElement>) {
    const { value: name, checked } = event.target;
    setTags(
      checked
        ? [...state.tags, name]
        : state.tags.filter((t) => !sameTag(t, name)),
    );
  }

  function applyCompany(value: string) {
    if (value !== state.company) setCompany(value);
  }

  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    setOpen(false);
    trigger.current?.focus();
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
            {visibleTags.length > 0 && (
              <fieldset className="flex min-w-0 flex-col py-2">
                <legend className={`${sectionLabel} px-3 pt-2 pb-1`}>Tag</legend>
                {visibleTags.map((tag) => (
                  <label
                    key={tag.id}
                    className="flex min-h-11 items-center gap-2 px-3 hover:bg-state-hover md:min-h-8"
                  >
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-accent-default"
                      checked={selected(tag.name)}
                      value={tag.name}
                      onChange={onTagChange}
                    />
                    <TagDot tag={tag.name} />
                    <span className="min-w-0 truncate" title={tag.name}>
                      {tag.name}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}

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
