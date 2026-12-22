import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import type { TagChoice } from "@/features/tags/api";
import { useBulkTag } from "@/features/tags/hooks/useBulkTag";
import {
  bulkResultMessage,
  tagFailureMessage,
} from "@/features/tags/utils/tagChoices";
import { TagDialog } from "@/features/tags/components/TagDialog";
import { useSelection } from "@/features/contacts/hooks/useSelection";
import { selectedText } from "@/features/contacts/utils/selection";

/** The design spec's failure line: adding a tag twice changes nothing. */
const RETRY_NOTE =
  " Retrying is safe, because adding a tag twice changes nothing.";

const contactsText = (n: number) => (n === 1 ? "1 contact" : `${n} contacts`);

const skippedNote = (tagName: string) =>
  `Contacts that already have ${tagName} are skipped.`;

/**
 * Bulk tagging (R13). From 768 px it replaces the toolbar: "10 contacts
 * selected · Clear · Add tag", so nothing shifts and no row is covered. On
 * phones it is the full-width "Add tag to 3 contacts" button in place of the
 * pager. Success clears the selection and gives exact counts; a failure keeps
 * the selection and offers Try again.
 */
export function BulkTagBar({ layout }: { layout: "toolbar" | "footer" }) {
  const [open, setOpen] = useState(false);
  const selection = useSelection();
  const bulk = useBulkTag();
  const toast = useToast();
  const title = `Add a tag to ${contactsText(selection.count)}`;
  const footerText = `Add tag to ${contactsText(selection.count)}`;

  function openDialog() {
    setOpen(true);
  }

  function closeDialog() {
    setOpen(false);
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
      setOpen(false);
      selection.drop(contactIds);
      toast(bulkResultMessage(tagName, result));
    } catch (error) {
      setOpen(false);
      toast(tagFailureMessage("add", error) + RETRY_NOTE, {
        tone: "danger",
        action: {
          label: "Try again",
          onAction: () => void send(choice, tagName, contactIds),
        },
      });
    }
  }

  const dialog = open && (
    <TagDialog
      title={title}
      note={skippedNote}
      pending={bulk.isPending}
      onSubmit={submit}
      onClose={closeDialog}
    />
  );

  if (layout === "footer") {
    return (
      <div className="border-t border-border-subtle px-4 py-3">
        <Button variant="primary" block onClick={openDialog}>
          {footerText}
        </Button>
        {dialog}
      </div>
    );
  }

  return (
    <div className="flex min-h-13 shrink-0 items-center gap-2 border-b border-border-subtle bg-state-selected px-4 py-2.5">
      <p className="flex items-center gap-2 font-medium text-accent-fg">
        <Check size={16} aria-hidden="true" />
        {selectedText(selection.count)}
      </p>
      <span className="ml-auto flex gap-2">
        <Button onClick={selection.clear}>Clear</Button>
        <Button variant="primary" onClick={openDialog}>
          <Plus size={14} aria-hidden="true" />
          Add tag
        </Button>
      </span>
      {dialog}
    </div>
  );
}
