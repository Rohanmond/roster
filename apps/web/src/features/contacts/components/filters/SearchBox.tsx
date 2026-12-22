import { SEARCH_MAX, SEARCH_MIN } from "@roster/shared";
import { Info, Search, X } from "lucide-react";
import {
  type ChangeEvent,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { inputClass } from "@/components/ui/TextField";
import { isSearchable } from "@/features/contacts/utils/listQuery";
import { useListQuery } from "@/features/contacts/hooks/useListQuery";

export const SEARCH_DEBOUNCE_MS = 250;

/**
 * Keeps what is being typed, and writes it to the URL 250 ms after the last
 * keystroke. Invalid drafts leave the last applied search in place.
 */
export function SearchBox() {
  const { state, setSearch, clearSearch } = useListQuery();
  const q = state.q;
  const [draft, setDraft] = useState(q);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [lastQ, setLastQ] = useState(q);
  // The newest setSearch, without restarting the timer when it changes.
  const commit = useEffectEvent(setSearch);
  const hintId = `${id}-hint`;

  // Back, Forward or "Clear search" changed the URL: show that in the box.
  // React's pattern for "adjust state when a prop changes": compare with the
  // last value during render, rather than an effect that renders twice.
  if (q !== lastQ) {
    setLastQ(q);
    if (q !== draft.trim()) setDraft(q);
  }

  const text = draft.trim();
  const showHint = text.length > 0 && !isSearchable(text);
  const tooLong = text.length > SEARCH_MAX;
  const applied = isSearchable(q);
  const minimumHint = applied
    ? `Type at least ${SEARCH_MIN} characters to search again.`
    : `Type at least ${SEARCH_MIN} characters to search name, email or phone.`;
  const hint = showHint && (
    <>
      <Info size={14} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 wrap-anywhere">
        {applied && `Still showing results for “${q}”. `}
        {tooLong ? `Search can be up to ${SEARCH_MAX} characters.` : minimumHint}
      </span>
    </>
  );
  const clearButton = draft && (
    <button
      type="button"
      aria-label="Clear search"
      onClick={clearDraft}
      className="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-text-muted hover:bg-state-hover hover:text-text-fg"
    >
      <X size={14} aria-hidden="true" />
    </button>
  );

  // Each keystroke clears the last timer, so only a pause writes the URL.
  useEffect(() => {
    if (showHint || text === q) return;
    const timer = setTimeout(() => commit(text), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, q, showHint]);

  function onDraftChange(event: ChangeEvent<HTMLInputElement>) {
    setDraft(event.target.value);
  }

  /** Empties the box and the URL at once, without the debounce wait. */
  function clearDraft() {
    setDraft("");
    if (q) clearSearch();
    input.current?.focus();
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 md:max-w-64">
      <label htmlFor={id} className="sr-only">
        Search contacts
      </label>
      <div className="relative">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-muted"
        />
        <input
          id={id}
          ref={input}
          value={draft}
          onChange={onDraftChange}
          type="search"
          placeholder="Search name, email or phone"
          autoComplete="off"
          aria-invalid={tooLong || undefined}
          aria-describedby={showHint ? hintId : undefined}
          className={`${inputClass} ${tooLong ? "border-danger-fg" : "border-border-strong"} pr-8 pl-8 [&::-webkit-search-cancel-button]:appearance-none`}
        />
        {clearButton}
      </div>
      {/* Always in the DOM, so screen readers announce the hint when it appears. */}
      <p
        id={hintId}
        aria-live="polite"
        className={`mt-1.5 flex items-start gap-1.5 text-small empty:hidden [&>svg]:mt-px ${tooLong ? "text-danger-fg" : "text-text-muted"}`}
      >
        {hint}
      </p>
    </div>
  );
}
