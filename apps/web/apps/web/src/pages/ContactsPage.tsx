import { useSession } from "@/features/auth/session";

/** Placeholder until the contact list lands in the next PR. */
export function ContactsPage() {
  const { data: user } = useSession();

  return (
    <>
      <header className="flex h-14 items-center border-b border-border-subtle px-4">
        <h1 className="text-page-title">All contacts</h1>
      </header>
      <p className="p-4 text-text-muted">Signed in as {user?.name}.</p>
    </>
  );
}
