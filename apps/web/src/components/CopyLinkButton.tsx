import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useCopy } from "@/hooks/useCopy";

/**
 * The URL holds the whole view, so copying it shares exactly what is on
 * screen. For two seconds after a copy the button reads "Link copied".
 */
export function CopyLinkButton() {
  const { copied, copy } = useCopy();
  const label = copied ? "Link copied" : "Copy link";
  const Icon = copied ? Check : Link2;
  const announcement = copied ? "Link copied" : "";

  async function copyLink() {
    await copy(window.location.href);
  }

  return (
    <>
      <Button aria-label={label} onClick={copyLink}>
        <Icon size={16} aria-hidden="true" />
        <span className="hidden md:inline">{label}</span>
      </Button>
      {/* Announced by screen readers without moving focus, on every width. */}
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </>
  );
}
