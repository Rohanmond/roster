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
  tagFailureMessage,
} from "@/features/tags/utils/tagChoices";

const RETRY_NOTE =
  " Retrying is safe, because removing a tag twice changes nothing.";

const removeNote = (tagName: string) =>
  tagName
    ? `Only selected contacts with ${tagName} will change.`
    : "Choose an existing tag to remove.";

/**
 * "Remove a tag from 10 contacts", as in Figma "Bulk tag removal". Success
 * clears the selection and gives exact counts. A failure stays in the dialog
 * with Try again, or shows as a toast if the dialog was closed meanwhile.
 */
export function BulkRemoveDialog({ onClose }: { onClose: () => void }) {
  const [failure, setFailure] = useState<TagFailure | null>(null);
  // React empties this when the dialog leaves the screen, however it left.
  const dialog = useRef<HTMLDivElement>(null);
  const selection = useSelection();
  const removal = useBulkRemoveTag();
  const toast = useToast();
  const title = `Remove a tag from ${contactsText(selection.count)}`;

  function submit(choice: TagChoice, tagName: string) {
    // Removing never offers Create, so the choice is always an existing tag.
    if (!("tagId" in choice)) return;
    void send(choice.tagId, tagName, [...selection.ids]);
  }

  /**
   * `contactIds` is fixed when Remove is pressed, and only those are unticked.
   * As in `BulkTagBar`, it awaits the promise because the answer can come
   * after this dialog has closed, when `mutate` callbacks no longer fire.
   */
  async function send(tagId: string, tagName: string, contactIds: string[]) {
    setFailure(null);
    try {
      const result = await removal.mutateAsync({ tagId, contactIds });
      const { title: done, detail } = bulkRemoveMessage(tagName, result);
      if (dialog.current) onClose();
      selection.drop(contactIds);
      toast(done, { detail });
    } catch (error) {
      if (dialog.current) {
        setFailure({ tagId, ...bulkRemoveFailure(tagName, error) });
        return;
      }
      toast(tagFailureMessage("remove", error) + RETRY_NOTE, {
        tone: "danger",
        action: {
          label: "Try again",
          onAction: () => void send(tagId, tagName, contactIds),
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
