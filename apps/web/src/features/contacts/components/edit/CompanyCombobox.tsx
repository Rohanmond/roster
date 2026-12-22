import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
  useId,
  useState,
} from "react";
import { inputClass } from "@/components/ui/TextField";
import { useCompanyNames } from "@/features/contacts/hooks/useCompanyNames";

/**
 * The edit form's Company field: free text, with the account's company names
 * suggested as you type (the ARIA combobox pattern). Suggestions start with
 * what is typed, ignoring letter case; when none do, the list goes away. The
 * value is whatever ends up in the box, picked or typed, so a new company
 * needs no extra step. ↑ and ↓ move through the list, Enter picks, Esc closes
 * the list without closing the panel.
 */
export function CompanyCombobox({
  value,
  onChange,
  onBlur,
  ref,
  name,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  ref: Ref<HTMLInputElement>;
  name: string;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  const draft = value.trim();
  const { data: names = [] } = useCompanyNames(draft, open);
  // The answer for the last prefix can lag the box by a keystroke, so keep
  // only names that still match what is typed.
  const matches = names.filter((n) =>
    n.toLowerCase().startsWith(draft.toLowerCase()),
  );
  const expanded = open && matches.length > 0;
  const listId = `${id}-list`;
  const helpId = `${id}-help`;
  const optionId = (index: number) => `${id}-option-${index}`;
  const activeId = expanded && active >= 0 ? optionId(active) : undefined;
  const borderClass = error ? "border-danger-fg" : "border-border-strong";

  function onType(event: ChangeEvent<HTMLInputElement>) {
    onChange(event.target.value);
    setOpen(true);
    setActive(-1);
  }

  function pick(name: string) {
    onChange(name);
    setOpen(false);
    setActive(-1);
  }

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setOpen(true);
      if (matches.length > 0) {
        setActive((active + step + matches.length) % matches.length);
      }
    } else if (event.key === "Enter" && expanded && active >= 0) {
      // Picks the suggestion instead of submitting the form.
      event.preventDefault();
      pick(matches[active] ?? value);
    } else if (event.key === "Escape" && expanded) {
      // Closes the list only: the panel and the sheet must not see this Esc.
      event.stopPropagation();
      event.nativeEvent.stopPropagation();
      close();
    }
  }

  /** A click shows the suggestions for what is already in the box. */
  function openList() {
    setOpen(true);
  }

  function onLeave() {
    close();
    onBlur();
  }

  /** Keeps focus in the box, so picking with the mouse is not a blur. */
  function keepFocus(event: MouseEvent) {
    event.preventDefault();
  }

  function onOptionClick(event: MouseEvent<HTMLLIElement>) {
    pick(event.currentTarget.dataset["name"] ?? value);
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="font-medium">
        Company
      </label>
      <input
        ref={ref}
        id={id}
        name={name}
        value={value}
        onChange={onType}
        onKeyDown={onKeyDown}
        onClick={openList}
        onBlur={onLeave}
        aria-required="true"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={activeId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? helpId : undefined}
        autoComplete="off"
        className={`${inputClass} ${borderClass}`}
      />
      {error && (
        <p id={helpId} className="text-small text-danger-fg">
          {error}
        </p>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Company suggestions"
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-56 overflow-y-auto rounded-md border border-border-default bg-surface-raised py-1 shadow-md"
      >
        {matches.map((match, index) => (
          <li
            key={match}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            data-name={match}
            onMouseDown={keepFocus}
            onClick={onOptionClick}
            className={`flex min-h-11 cursor-pointer items-center px-3 hover:bg-state-hover md:min-h-8 ${index === active ? "bg-state-selected" : ""}`}
          >
            <span className="truncate">{match}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
