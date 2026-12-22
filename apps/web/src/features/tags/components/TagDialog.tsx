import { TAG_NAME_MAX, type TagRef } from "@roster/shared";
import { Info, Search, X } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/TextField";
import { trapTab } from "@/lib/focusTrap";
import type { TagChoice } from "../api";
import { useTags } from "../hooks/useTags";
import { removableTags, tagOptions, type TwoLines } from "../utils/tagChoices";
import { TagPill } from "./TagPill";

const TOO_LONG_TEXT = `Tag names can be up to ${TAG_NAME_MAX} characters.`;

const WORDING = {
  add: {
    search: "Find or create a tag",
    verb: "Add",
    pending: "Adding…",
    variant: "primary",
  },
  remove: {
    search: "Find a tag",
    verb: "Remove",
    pending: "Removing…",
    variant: "danger",
  },
} as const;

/** A try that failed, and the tag it was for. */
export interface TagFailure extends TwoLines {
  tag: TagRef;
}

/** The picked option: an existing tag, or the typed name to create. */
type Picked = { kind: "tag"; tag: TagRef } | { kind: "new"; name: string };

const NEW = "new";

function pickedName(picked: Picked | null): string {
  if (!picked) return "";
  return picked.kind === "tag" ? picked.tag.name : picked.name;
}

function toChoice(picked: Picked): TagChoice {
  return picked.kind === "tag"
    ? { tagId: picked.tag.id }
    : { name: picked.name };
}

/** Which option `key` names, among the ones shown now. */
function findPicked(
  key: string | null,
  matches: TagRef[],
  createName: string | null,
): Picked | null {
  if (key === NEW) return createName ? { kind: "new", name: createName } : null;
  const tag = matches.find((t) => t.id === key);
  return tag ? { kind: "tag", tag } : null;
}

/**
 * "Add a tag to 10 contacts", as in Figma "bulk tagging", and the same for
 * one contact from the panel. Search narrows the tags; a name no tag has is
 * offered as "Create". "Remove a tag from 10 contacts" is the same picker with
 * only the tags in use and no Create. Nothing is preselected. Esc or Cancel
 * closes, Tab stays inside, and focus goes back to where it was.
 */
export function TagDialog({
  ref,
  action = "add",
  title,
  skipIds,
  note,
  failure,
  pending,
  onSubmit,
  onClose,
}: {
  /** Set while the dialog is on screen. */
  ref?: Ref<HTMLDivElement>;
  action?: "add" | "remove";
  title: string;
  /** Tags not to offer when adding, such as the ones the contact has. */
  skipIds?: ReadonlySet<string>;
  /** A line under the list, such as who is skipped. No name until one is picked. */
  note?: (tagName: string) => string;
  /** Stays, with Try again, until another tag is picked. */
  failure?: TagFailure | null;
  pending: boolean;
  onSubmit: (choice: TagChoice, tagName: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const tagsQuery = useTags();

  const words = WORDING[action];
  const removing = action === "remove";
  const all = tagsQuery.data ?? [];
  const { matches, createName } = removing
    ? removableTags(all, text)
    : tagOptions(all, text, skipIds);
  // A failed try holds its own tag. It may have worked, and then the refreshed
  // list no longer offers that tag.
  const tried = failure?.tag.id === pickedKey ? failure : null;
  // Any other pick that the search has hidden no longer counts.
  const picked: Picked | null = tried
    ? { kind: "tag", tag: tried.tag }
    : findPicked(pickedKey, matches, createName);
  const name = pickedName(picked);
  const failed = pending ? null : tried;
  const idleText = failed ? "Try again" : `${words.verb} ${name || "tag"}`;
  const submitText = pending ? words.pending : idleText;
  // Red only when the next press removes the tag just picked, as in Figma.
  const plain = removing && (!picked || failed);
  const submitVariant = plain ? "secondary" : words.variant;
  const noteText = note?.(name);
  const empty = matches.length === 0 && !createName;
  const listMessage = tagsQuery.isPending ? "Loading tags…" : "No tags match.";
  const loadFailed = tagsQuery.isError && !tagsQuery.data;
  // Create is not offered past the limit, so say why.
  const tooLong = !removing && text.trim().length > TAG_NAME_MAX;
  const hintId = `${titleId}-hint`;

  useEffect(() => {
    const before = document.activeElement;
    search.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  // The button was off while it sent, which drops the keyboard's place.
  useEffect(() => {
    if (failure && !pending) submitButton.current?.focus();
  }, [failure, pending]);

  function onType(event: ChangeEvent<HTMLInputElement>) {
    setText(event.target.value);
  }

  function retryTags() {
    void tagsQuery.refetch();
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    setPickedKey(event.target.value);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (picked && !pending) onSubmit(toChoice(picked), name);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Enter in a field submits its form. A removal needs the button itself.
    const inField = event.target instanceof HTMLInputElement;
    if (removing && inField && event.key === "Enter") event.preventDefault();
    if (event.key === "Escape") {
      // The sheet behind listens for Esc too: this one only closes the dialog.
      event.stopPropagation();
      event.nativeEvent.stopPropagation();
      onClose();
    }
    if (event.key === "Tab" && root.current) {
      event.nativeEvent.stopPropagation();
      trapTab(event.nativeEvent, root.current);
    }
  }

  return (
    <div
      ref={ref}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4"
      onKeyDown={onKeyDown}
    >
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col rounded-lg border border-border-default bg-surface-raised shadow-lg"
      >
        <form onSubmit={submit} className="flex min-h-0 flex-col">
          <div className="flex items-start justify-between gap-2 px-5 pt-5">
            <h2
              id={titleId}
              title={title}
              className="line-clamp-2 text-lg font-semibold wrap-anywhere"
            >
              {title}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-state-hover"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-5 py-4">
            <label className="relative block">
              <span className="sr-only">{words.search}</span>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-faint"
              />
              <input
                ref={search}
                value={text}
                onChange={onType}
                placeholder={words.search}
                autoComplete="off"
                aria-invalid={tooLong || undefined}
                aria-describedby={tooLong ? hintId : undefined}
                className={`${inputClass} border-border-strong pl-9`}
              />
            </label>
            {tooLong && (
              <p id={hintId} className="text-small text-danger-fg">
                {TOO_LONG_TEXT}
              </p>
            )}

            {loadFailed && (
              <p
                role="alert"
                className="flex items-center gap-2 text-danger-fg"
              >
                Couldn’t load tags.
                <button
                  type="button"
                  className="font-medium underline"
                  onClick={retryTags}
                >
                  Try again
                </button>
              </p>
            )}
            {!loadFailed && empty && (
              <p className="text-text-muted">{listMessage}</p>
            )}
            {!loadFailed && !empty && (
              <fieldset
                disabled={pending}
                className="flex min-w-0 flex-col gap-1.5"
              >
                <legend className="sr-only">Tags</legend>
                {matches.map((tag) => (
                  <Option
                    key={tag.id}
                    value={tag.id}
                    checked={pickedKey === tag.id}
                    onChange={onPick}
                  >
                    <TagPill name={tag.name} />
                  </Option>
                ))}
                {createName && (
                  <Option
                    value={NEW}
                    checked={pickedKey === NEW}
                    onChange={onPick}
                  >
                    <span className="min-w-0 truncate" title={createName}>
                      Create “{createName}”
                    </span>
                  </Option>
                )}
              </fieldset>
            )}

            {noteText && (
              <p className="flex items-center gap-1.5 text-small text-text-muted">
                <Info size={14} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 wrap-anywhere">{noteText}</span>
              </p>
            )}
          </div>

          {/* Outside the scrolling list, so a long one can't hide it. */}
          {failed && (
            <div
              role="alert"
              className="mx-5 mb-4 rounded-md bg-danger-bg px-3 py-2.5 wrap-anywhere text-danger-fg"
            >
              <p className="font-medium">{failed.title}</p>
              <p className="mt-1 text-small">{failed.detail}</p>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border-subtle px-5 py-3">
            <Button onClick={onClose}>Cancel</Button>
            <Button
              ref={submitButton}
              type="submit"
              variant={submitVariant}
              disabled={!picked || pending}
              className="min-w-0"
            >
              <span className="truncate" title={submitText}>
                {submitText}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** One radio row: a card that highlights when picked, as in the Figma frame. */
function Option({
  value,
  checked,
  onChange,
  children,
}: {
  value: string;
  checked: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  children: ReactNode;
}) {
  const state = checked
    ? "border-accent-default bg-state-selected"
    : "border-transparent bg-surface-subtle hover:bg-state-hover";
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 md:min-h-10 ${state}`}
    >
      <input
        type="radio"
        name="tag"
        value={value}
        checked={checked}
        onChange={onChange}
        className="size-4 shrink-0 accent-accent-default"
      />
      {children}
    </label>
  );
}
