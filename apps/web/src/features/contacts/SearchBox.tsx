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
import { SEARCH_MIN } from "./listQuery";
import { useListQuery } from "./hooks/useListQuery";

export const SEARCH_DEBOUNCE_MS = 250;

/**
 * Keeps what is being typed, and writes it to the URL 250 ms after the last
 * keystroke. Under 2 characters it shows a hint and sends nothing.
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
  const tooShort = text.length > 0 && text.length < SEARCH_MIN;
  // Under the minimum the old results stay on screen, so say which search
  // they belong to instead of leaving them unexplained.
  const hintText = q
    ? `Still showing results for “${q}”. Type at least ${SEARCH_MIN} characters to search again.`
    : `Type at least ${SEARCH_MIN} characters to search name, email or phone.`;
  // The short hint stays on one line; the longer one may wrap.
  const hintWrap = q ? "" : "md:whitespace-nowrap";
  const hint = tooShort && (
    <>
      <Info size={14} aria-hidden="true" className="shrink-0" />
      {hintText}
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
    if (tooShort || text === q) return;
    const timer = setTimeout(() => commit(text), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, q, tooShort]);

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
          aria-describedby={tooShort ? hintId : undefined}
          className={`${inputClass} border-border-strong pr-8 pl-8 [&::-webkit-search-cancel-button]:appearance-none`}
        />
        {clearButton}
      </div>
      {/* Always in the DOM, so screen readers announce the hint when it appears. */}
      <p
        id={hintId}
        aria-live="polite"
        className={`flex items-start gap-1.5 text-small text-text-muted empty:hidden ${hintWrap} [&>svg]:mt-0.5`}
      >
        {hint}
      </p>
    </div>
  );
}
