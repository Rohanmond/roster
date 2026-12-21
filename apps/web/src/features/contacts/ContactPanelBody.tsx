import type { ContactDetail } from "@roster/shared";
import { AlertCircle } from "lucide-react";
import { useState } from "react";
import { Link, type To } from "react-router";
import { RequestError } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActivityList } from "./ActivityList";
import { ContactForm } from "./ContactForm";
import { ContactDetails } from "./ContactDetails";
import { useActivity, useContact } from "./hooks/useContact";

/** The panel's body in exactly one state: loading, not found, failed or loaded. */
export function ContactPanelBody({ id, closeTo }: { id: string; closeTo: To }) {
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
  if (notFound) {
    return (
      <EmptyState
        role="alert"
        title="This contact doesn’t exist."
        actions={
          <Link to={closeTo} className="font-medium text-accent-fg underline">
            Back to contacts
          </Link>
        }
      />
    );
  }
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
