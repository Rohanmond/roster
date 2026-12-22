import type { ContactDetail } from "@roster/shared";
import { AlertCircle, ArrowLeft, UserRoundX } from "lucide-react";
import { useState } from "react";
import type { To } from "react-router";
import { RequestError } from "@/api/client";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActivityList } from "./ActivityList";
import { ContactForm } from "../edit/ContactForm";
import { ContactDetails } from "./ContactDetails";
import { useActivity, useContact } from "@/features/contacts/hooks/useContact";

/** The panel's body in exactly one state: loading, not found, failed or loaded. */
export function ContactPanelBody({ id, closeTo }: { id: string; closeTo: To }) {
  // Express reserves this path for company suggestions, which return an array.
  if (id.toLowerCase() === "companies")
    return <MissingContact closeTo={closeTo} />;
  return <ContactContent id={id} closeTo={closeTo} />;
}

function MissingContact({ closeTo }: { closeTo: To }) {
  return (
    <EmptyState
      role="alert"
      icon={<UserRoundX size={18} />}
      title="This contact doesn’t exist."
      description="Check the link or return to your list to find another contact."
      actions={
        <ButtonLink to={closeTo} replace variant="primary">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to contacts
        </ButtonLink>
      }
    />
  );
}

function ContactContent({ id, closeTo }: { id: string; closeTo: To }) {
  // Both requests need only the route id. Neither waits for the other.
  const details = useContact(id);
  const activity = useActivity(id);
  // The contact as it was when Edit was clicked. The form keeps this copy, so a
  // background refetch never changes the version a save is checked against.
  const [editing, setEditing] = useState<ContactDetail | null>(null);
  const { data: contact, error } = details;
  const notFound = error instanceof RequestError && error.status === 404;

  function startEditing() {
    setEditing(contact ?? null);
  }

  function stopEditing() {
    setEditing(null);
  }

  function retry() {
    void details.refetch();
    if (activity.isError) void activity.refetch();
  }

  // A contact the API now says is gone beats the copy in the cache.
  if (notFound) return <MissingContact closeTo={closeTo} />;
  // Tags and activity step aside while the fields are being edited.
  if (editing) {
    return <ContactForm contact={editing} onClose={stopEditing} />;
  }
  if (contact) {
    return (
      <>
        <ContactDetails contact={contact} onEdit={startEditing} />
        <ActivityList query={activity} />
      </>
    );
  }
  if (details.isError) {
    return (
      <EmptyState
        role="alert"
        tone="danger"
        icon={<AlertCircle size={18} />}
        title="Couldn’t load this contact"
        actions={
          <Button variant="primary" onClick={retry}>
            Try again
          </Button>
        }
      />
    );
  }
  return <PanelSkeleton />;
}

/** Placeholders with the loaded panel's shape: avatar and name, then fields. */
function PanelSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-5 p-5">
      <span className="flex items-center gap-3">
        <span className="size-10 rounded-full bg-state-hover" />
        <span className="flex flex-col gap-2">
          <span className="h-3 w-40 rounded-full bg-state-hover" />
          <span className="h-2 w-24 rounded-full bg-state-hover" />
        </span>
      </span>
      {[0, 1, 2, 3, 4].map((row) => (
        <span key={row} className="flex gap-6">
          <span className="h-2 w-20 rounded-full bg-state-hover" />
          <span className="h-2 w-40 rounded-full bg-state-hover" />
        </span>
      ))}
    </div>
  );
}
