import { Check, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import type { TagChoice } from "@/features/tags/api";
import { useBulkTag } from "@/features/tags/hooks/useBulkTag";
import {
  bulkResultMessage,
  contactsText,
  tagFailureMessage,
} from "@/features/tags/utils/tagChoices";
import { TagDialog } from "@/features/tags/components/TagDialog";
import { useSelection } from "@/features/contacts/hooks/useSelection";
import { selectedText } from "@/features/contacts/utils/selection";
import { BulkRemoveDialog } from "./BulkRemoveDialog";

/** The design spec's failure line: adding a tag twice changes nothing. */
const RETRY_NOTE =
  " Retrying is safe, because adding a tag twice changes nothing.";

const skippedNote = (tagName: string) =>
  tagName && `Contacts that already have ${tagName} are skipped.`;

/**
 * Bulk tagging (R13). From 768 px it replaces the toolbar: "10 contacts
 * selected · Clear", then "Remove tag · Add tag" on the right, so nothing
 * shifts and no row is covered. On phones the two tag buttons share a row above
 * the pager, and the line above the cards gives the count. Success clears the
 * selection and gives exact counts; a failure keeps the selection and offers
 * Try again.
 */
export function BulkTagBar({ layout }: { layout: "toolbar" | "footer" }) {
  const [open, setOpen] = useState<"add" | "remove" | null>(null);
  const selection = useSelection();
  const bulk = useBulkTag();
  const toast = useToast();
  const title = `Add a tag to ${contactsText(selection.count)}`;

  function openAdd() {
    setOpen("add");
  }

  function openRemove() {
    setOpen("remove");
  }

  function closeDialog() {
    setOpen(null);
  }

  function submit(choice: TagChoice, tagName: string) {
    void send(choice, tagName, [...selection.ids]);
  }

  /**
   * `contactIds` is fixed when Add is pressed, so Try again sends to the same
   * contacts even if the ticks changed since. Success unticks only those.
   * It awaits the promise rather than passing callbacks to `mutate`: Try
   * again can run after this bar has unmounted (every tick was cleared, then
   * others made), and `mutate` callbacks never fire for an unmounted bar.
   */
  async function send(
    choice: TagChoice,
    tagName: string,
    contactIds: string[],
  ) {
    try {
      const result = await bulk.mutateAsync({ choice, contactIds });
      setOpen(null);
      selection.drop(contactIds);
      toast(bulkResultMessage(tagName, result));
    } catch (error) {
      setOpen(null);
      toast(tagFailureMessage("add", error) + RETRY_NOTE, {
        tone: "danger",
        action: {
          label: "Try again",
          onAction: () => void send(choice, tagName, contactIds),
        },
      });
    }
  }

  const dialogs = (
    <>
      {open === "add" && (
        <TagDialog
          title={title}
          note={skippedNote}
          pending={bulk.isPending}
          onSubmit={submit}
          onClose={closeDialog}
        />
      )}
      {open === "remove" && <BulkRemoveDialog onClose={closeDialog} />}
    </>
  );

  // A pair with matching icons, the main one last, as in the dialogs.
  const footer = layout === "footer";
  const tagButtons = (
    <>
      <Button block={footer} onClick={openRemove}>
        <Minus size={14} aria-hidden="true" />
        Remove tag
      </Button>
      <Button variant="primary" block={footer} onClick={openAdd}>
        <Plus size={14} aria-hidden="true" />
        Add tag
      </Button>
    </>
  );

  if (footer) {
    return (
      <div className="flex gap-2 border-t border-border-subtle px-4 py-3">
        {tagButtons}
        {dialogs}
      </div>
    );
  }

  return (
    <div className="flex min-h-13 shrink-0 items-center gap-2 border-b border-border-subtle bg-state-selected px-4 py-2.5">
      <p className="flex items-center gap-2 font-medium text-accent-fg">
        <Check size={16} aria-hidden="true" />
        {selectedText(selection.count)}
      </p>
      <Button variant="text" onClick={selection.clear}>
        Clear
      </Button>
      <span className="ml-auto flex gap-2">{tagButtons}</span>
      {dialogs}
    </div>
  );
}
