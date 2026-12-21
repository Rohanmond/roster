import { ArrowLeft, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useEffectEvent, useRef } from "react";
import { Link, type To, useNavigate } from "react-router";
import { RequestError } from "@/api/client";
import { ContactPanelBody } from "./ContactPanelBody";
import { useCloseContactLink, useContact } from "./hooks/useContact";

/**
 * Where the panel sits, from the design spec's layout table:
 * beside the list from 1280 px, a sheet over it from 768 px, a full page below.
 */
export type PanelLayout = "side" | "sheet" | "page";

const frameClass: Record<PanelLayout, string> = {
  side: "flex w-110 shrink-0 flex-col border-l border-border-default bg-surface-default",
  sheet:
    "fixed inset-y-0 right-0 z-30 flex w-full max-w-120 flex-col border-l border-border-default bg-surface-default shadow-lg motion-safe:animate-[sheet-in_200ms_ease-out]",
  // Over the list, which stays mounted underneath, so Back finds it scrolled
  // where it was and focus can return to the card.
  page: "fixed inset-0 z-30 flex flex-col bg-surface-default",
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Moves Tab and Shift+Tab through the sheet's controls only, wrapping at the
 * ends, so focus never leaves the dialog. Focus that is somehow outside comes
 * back in on the next Tab.
 */
function trapTab(event: globalThis.KeyboardEvent, root: HTMLElement) {
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const active = document.activeElement ?? document.body;
  const after = (el: HTMLElement) =>
    Boolean(
      active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  const before = items.filter((el) => el !== active && !after(el));
  const next = event.shiftKey
    ? (before.at(-1) ?? items.at(-1))
    : (items.find(after) ?? items[0]);
  if (!next) return;
  event.preventDefault();
  next.focus();
}

const iconButton =
  "inline-flex size-8 items-center justify-center rounded-md text-text-muted hover:bg-state-pressed hover:text-text-fg";

/** One contact: its fields, tags and activity (R7, R14). */
export function ContactPanel({
  id,
  layout,
}: {
  id: string;
  layout: PanelLayout;
}) {
  const query = useContact(id);
  const closeTo = useCloseContactLink();
  const navigate = useNavigate();
  const frame = useRef<HTMLElement>(null);
  const close = useEffectEvent(() => void navigate(closeTo));
  const keepTabInside = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (frame.current) trapTab(event, frame.current);
  });
  const { data: contact, error } = query;
  const notFound = error instanceof RequestError && error.status === 404;
  const isPage = layout === "page";
  const isSheet = layout === "sheet";
  const title = isPage ? "Contact" : "Contact details";
  // A sheet covers the list, so it is a modal dialog; the side panel is not.
  const role = isSheet ? "dialog" : undefined;
  const back = (
    <Link to={closeTo} aria-label="Back to contacts" className={iconButton}>
      <ArrowLeft size={16} aria-hidden="true" />
    </Link>
  );
  const closeLink = (
    <Link to={closeTo} aria-label="Close contact" className={iconButton}>
      <X size={16} aria-hidden="true" />
    </Link>
  );

  // The sheet is modal: Tab stays inside it and Esc closes it wherever focus
  // is, so these listen on the document, not on the sheet.
  useEffect(() => {
    if (!isSheet) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") close();
      if (event.key === "Tab") keepTabInside(event);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isSheet]);

  // The side panel and the phone page close on Esc from anywhere inside them.
  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (isSheet || event.key !== "Escape") return;
    event.stopPropagation();
    void navigate(closeTo);
  }

  function retry() {
    void query.refetch();
  }

  return (
    <>
      {isSheet && <Backdrop to={closeTo} />}
      <section
        ref={frame}
        aria-label={title}
        role={role}
        aria-modal={isSheet || undefined}
        onKeyDown={closeOnEscape}
        className={frameClass[layout]}
      >
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border-subtle px-4">
          {isPage && back}
          <p className="flex-1 font-semibold">{title}</p>
          {!isPage && closeLink}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ContactPanelBody
            contact={contact}
            notFound={notFound}
            failed={query.isError}
            closeTo={closeTo}
            onRetry={retry}
          />
        </div>
      </section>
    </>
  );
}

/** The dim layer behind the sheet. Clicking it closes, like Esc. */
function Backdrop({ to }: { to: To }) {
  return (
    <Link
      to={to}
      tabIndex={-1}
      aria-hidden="true"
      className="fixed inset-0 z-20 bg-black/20"
    />
  );
}
