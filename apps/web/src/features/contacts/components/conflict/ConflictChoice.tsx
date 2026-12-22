import { type ChangeEvent, useId, useState } from "react";
import { TextField } from "@/components/ui/TextField";
import { FIELD_LABELS } from "@/features/contacts/utils/contactFormValues";
import { formatAgo, formatExact } from "@/features/contacts/utils/format";
import { checkValue, type Contested, type Pick } from "@/features/contacts/utils/mergeContact";

const TAKEN_TEXT = "Another contact already uses this email";

const cardClass =
  "flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-default";

/** A blank value reads "blank", as the activity list does. */
function Value({ value }: { value: string | null }) {
  if (value === null) return <span className="text-text-muted">blank</span>;
  return <span className="break-words">{value}</span>;
}

/** One answer: a radio with who made it, and the value beneath. */
function Option({
  name,
  checked,
  onSelect,
  who,
  when,
  value,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  who: string;
  when?: string | null;
  value: string | null;
}) {
  const stateClass = checked
    ? "border-accent-default bg-state-selected"
    : "border-border-default";
  const time = when && (
    <>
      {" · "}
      <time dateTime={when} title={formatExact(when)}>
        {formatAgo(when)}
      </time>
    </>
  );
  return (
    <label className={`${cardClass} ${stateClass}`}>
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="mt-1 size-4 shrink-0 accent-accent-default"
      />
      <span className="flex min-w-0 flex-col">
        <span className="text-small text-text-muted">
          {who}
          {time}
        </span>
        <Value value={value} />
      </span>
    </label>
  );
}

/**
 * One field both people changed: its old value, the two answers, and "Enter a
 * different value". It is a radio group named by the field, with nothing
 * preselected. A typed value is checked with the form's own rules for that
 * field. `taken` is the server's duplicate-email answer for this field.
 */
export function ConflictChoice({
  contested,
  pick,
  otherName,
  taken,
  onPick,
}: {
  contested: Contested;
  pick: Pick | undefined;
  /** "Dana’s edit", or "Your edit in another tab". */
  otherName: string;
  taken: boolean;
  onPick: (pick: Pick) => void;
}) {
  const { field } = contested;
  const id = useId();
  const [blurred, setBlurred] = useState(false);
  const label = FIELD_LABELS[field];
  const custom = pick?.kind === "custom" ? pick : null;
  const checked = custom ? checkValue(field, custom.text) : null;
  const typed = custom ? custom.text !== "" : false;
  const invalid = checked && !checked.ok && (typed || blurred);
  const takenText = taken ? TAKEN_TEXT : "";
  const error = (invalid && !checked.ok ? checked.message : "") || takenText;

  function pickMine() {
    onPick({ kind: "mine" });
  }

  function pickTheirs() {
    onPick({ kind: "theirs" });
  }

  function pickCustom() {
    onPick({ kind: "custom", text: custom?.text ?? "" });
  }

  function onType(event: ChangeEvent<HTMLInputElement>) {
    onPick({ kind: "custom", text: event.target.value });
  }

  function onLeave() {
    setBlurred(true);
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      className="flex flex-col gap-2"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span id={`${id}-label`} className="font-medium">
          {label}
        </span>
        <span className="min-w-0 truncate text-small text-text-muted">
          Was: {contested.base ?? "blank"}
        </span>
      </div>
      <Option
        name={id}
        checked={pick?.kind === "mine"}
        onSelect={pickMine}
        who="Your edit"
        value={contested.mine}
      />
      <Option
        name={id}
        checked={pick?.kind === "theirs"}
        onSelect={pickTheirs}
        who={otherName}
        when={contested.at}
        value={contested.theirs}
      />
      {/* A radio like the other two, so it is in the group and works by
          keyboard; the design shows it as a plain link under the cards. */}
      <label className="w-fit cursor-pointer text-small font-medium text-accent-fg hover:underline has-[:focus-visible]:underline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-default">
        <input
          type="radio"
          name={id}
          checked={custom !== null}
          onChange={pickCustom}
          className="sr-only"
        />
        Enter a different value
      </label>
      {custom && (
        <TextField
          label={`Different value for ${label.toLowerCase()}`}
          value={custom.text}
          onChange={onType}
          onBlur={onLeave}
          error={error}
          autoFocus
        />
      )}
    </div>
  );
}
