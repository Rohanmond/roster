import type { TagRef } from "@roster/shared";
import { useRef, useState } from "react";
import { useToast } from "@/hooks/useToast";
import { useSelection } from "@/features/contacts/hooks/useSelection";
import type { TagChoice } from "@/features/tags/api";
import {
  TagDialog,
  type TagFailure,
} from "@/features/tags/components/TagDialog";
import { useBulkRemoveTag } from "@/features/tags/hooks/useBulkTag";
import {
  bulkRemoveFailure,
  bulkRemoveMessage,
  contactsText,
} from "@/features/tags/utils/tagChoices";

const removeNote = (tagName: string) =>
  tagName
    ? `Only selected contacts with ${tagName} will change.`
    : "Choose an existing tag to remove.";

/** A removal that failed, with all that Try again needs to send it again. */
interface Attempt extends TagFailure {
  contactIds: string[];
}

/**
 * "Remove a tag from 10 contacts", as in Figma "Bulk tag removal". Success
 * clears the selection and gives exact counts. A failure stays in the dialog
 * with Try again, or shows as a toast if the dialog was closed meanwhile.
 * Either way it keeps its own tag and contacts, whatever a refresh changes.
 */
export function BulkRemoveDialog({ onClose }: { onClose: () => void }) {
  const [failure, setFailure] = useState<Attempt | null>(null);
  // React empties this when the dialog leaves the screen, however it left.
  const dialog = useRef<HTMLDivElement>(null);
  const selection = useSelection();
  const removal = useBulkRemoveTag();
  const toast = useToast();
  const title = `Remove a tag from ${contactsText(selection.count)}`;

  function submit(choice: TagChoice, tagName: string) {
    // Removing never offers Create, so the choice is always an existing tag.
    if (!("tagId" in choice)) return;
    const again = failure?.tag.id === choice.tagId;
    const contactIds = again ? failure.contactIds : [...selection.ids];
    void send({ id: choice.tagId, name: tagName }, contactIds);
  }

  /**
   * `contactIds` is fixed when Remove is pressed, and only those are unticked.
   * As in `BulkTagBar`, it awaits the promise because the answer can come
   * after this dialog has closed, when `mutate` callbacks no longer fire.
   */
  async function send(tag: TagRef, contactIds: string[]) {
    try {
      const result = await removal.mutateAsync({ tagId: tag.id, contactIds });
      const { title: done, detail } = bulkRemoveMessage(tag.name, result);
      if (dialog.current) onClose();
      selection.drop(contactIds);
      toast(done, { detail });
    } catch (error) {
      const failed = bulkRemoveFailure(tag.name, error);
      if (dialog.current) {
        setFailure({ tag, contactIds, ...failed });
        return;
      }
      toast(failed.title, {
        tone: "danger",
        detail: failed.detail,
        action: {
          label: "Try again",
          onAction: () => void send(tag, contactIds),
        },
      });
    }
  }

  return (
    <TagDialog
      ref={dialog}
      action="remove"
      title={title}
      note={removeNote}
      failure={failure}
      pending={removal.isPending}
      onSubmit={submit}
      onClose={onClose}
    />
  );
}
