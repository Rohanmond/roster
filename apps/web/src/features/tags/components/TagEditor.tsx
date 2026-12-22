import type { ContactDetail } from "@roster/shared";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/useToast";
import { fullName } from "@/features/contacts/utils/format";
import type { TagChoice } from "../api";
import { useAddTag, useRemoveTag } from "../hooks/useContactTags";
import { tagFailureMessage } from "../utils/tagChoices";
import { TagDialog } from "./TagDialog";
import { TagPill } from "./TagPill";

/**
 * The panel's Tags line (R12): each tag with a × to remove it, and + to add
 * one, existing or new. Every change saves at once; there is no Save button.
 * A failure shows a toast and leaves the tags as the server has them.
 */
export function TagEditor({ contact }: { contact: ContactDetail }) {
  const [adding, setAdding] = useState(false);
  const add = useAddTag(contact.id);
  const remove = useRemoveTag(contact.id);
  const toast = useToast();
  const hasTags = contact.tags.length > 0;
  const ownIds = new Set(contact.tags.map((tag) => tag.id));
  // One tag change at a time: the controls rest until the last one answers.
  const busy = add.isPending || remove.isPending;
  const addControl = hasTags ? (
    <button
      type="button"
      aria-label="Add tag"
      disabled={busy}
      onClick={openDialog}
      className="inline-flex size-6 items-center justify-center rounded text-text-muted hover:bg-state-hover disabled:opacity-50"
    >
      <Plus size={14} aria-hidden="true" />
    </button>
  ) : (
    <span className="text-text-muted">
      No tags yet.{" "}
      <button
        type="button"
        disabled={busy}
        onClick={openDialog}
        className="font-medium text-accent-fg hover:underline disabled:opacity-50"
      >
        Add tag
      </button>
    </span>
  );

  function openDialog() {
    setAdding(true);
  }

  function closeDialog() {
    setAdding(false);
  }

  function addTag(choice: TagChoice) {
    add.mutate(choice, {
      onSuccess: closeDialog,
      onError: (error) =>
        toast(tagFailureMessage("add", error), { tone: "danger" }),
    });
  }

  function removeFor(tagId: string) {
    return function removeTag() {
      remove.mutate(tagId, {
        onError: (error) =>
          toast(tagFailureMessage("remove", error), { tone: "danger" }),
      });
    };
  }

  return (
    <span className="flex flex-wrap items-center gap-1">
      {contact.tags.map((tag) => (
        <TagPill
          key={tag.id}
          name={tag.name}
          removing={busy}
          onRemove={removeFor(tag.id)}
        />
      ))}
      {addControl}
      {adding && (
        <TagDialog
          title={`Add a tag to ${fullName(contact)}`}
          skipIds={ownIds}
          pending={add.isPending}
          onSubmit={addTag}
          onClose={closeDialog}
        />
      )}
    </span>
  );
}
