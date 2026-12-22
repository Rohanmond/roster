import { Check } from "lucide-react";
import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  useId,
  useState,
} from "react";
import { inputClass } from "@/components/ui/TextField";
import { useCompanyNames } from "@/features/contacts/hooks/useCompanyNames";
import { sectionLabel } from "./panelClasses";

/**
 * The filter menu's company picker: type to narrow the account's company
 * names, then pick one. Enter applies exactly what was typed. The parent
 * gives it `key={company}`, so it starts afresh when the URL changes.
 */
export function CompanyField({
  company,
  onApply,
}: {
  company: string;
  onApply: (company: string) => void;
}) {
  const [draft, setDraft] = useState(company);
  const id = useId();
  const { data: names = [] } = useCompanyNames(draft.trim());
  const listId = `${id}-suggestions`;
  const current = company.toLowerCase();

  function onDraftChange(event: ChangeEvent<HTMLInputElement>) {
    setDraft(event.target.value);
  }

  function applyOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    onApply(draft.trim());
  }

  /** Each suggestion carries its name as its value. Choosing the chosen one clears it. */
  function pick(event: MouseEvent<HTMLButtonElement>) {
    const name = event.currentTarget.value;
    onApply(name.toLowerCase() === current ? "" : name);
  }

  return (
    <div className="flex flex-col gap-1.5 p-3">
      <label htmlFor={id} className={sectionLabel}>
        Company
      </label>
      <input
        id={id}
        value={draft}
        onChange={onDraftChange}
        onKeyDown={applyOnEnter}
        placeholder="Type to find a company"
        autoComplete="off"
        aria-controls={listId}
        className={`${inputClass} border-border-strong`}
      />
      <ul
        id={listId}
        aria-label="Company suggestions"
        className="-mx-3 flex max-h-44 flex-col overflow-y-auto empty:hidden"
      >
        {names.map((name) => (
          <li key={name}>
            <CompanyOption
              name={name}
              selected={name.toLowerCase() === current}
              onPick={pick}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One company name. The chosen one carries a tick. */
function CompanyOption({
  name,
  selected,
  onPick,
}: {
  name: string;
  selected: boolean;
  onPick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const tick = selected && <Check size={14} aria-hidden="true" />;
  const selectedClass = selected ? "bg-state-selected font-medium" : "";
  return (
    <button
      type="button"
      value={name}
      aria-pressed={selected}
      onClick={onPick}
      className={`flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left hover:bg-state-hover md:min-h-8 ${selectedClass}`}
    >
      <span className="truncate">{name}</span>
      {tick}
    </button>
  );
}
