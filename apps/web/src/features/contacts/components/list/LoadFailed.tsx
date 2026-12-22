import { AlertCircle, Check, Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useCopy } from "@/hooks/useCopy";

/** The list could not load: say why, show the request ID, offer Try again. */
export function LoadFailed({
  reason,
  requestId,
  onRetry,
}: {
  reason: string | undefined;
  requestId: string | undefined;
  onRetry: () => void;
}) {
  const reasonLine = reason && <p>{reason}</p>;
  const requestLine = requestId && <RequestId id={requestId} />;

  return (
    <EmptyState
      role="alert"
      tone="danger"
      icon={<AlertCircle size={18} />}
      title="Couldn’t load contacts"
      description={
        <>
          {reasonLine}
          {requestLine}
        </>
      }
      actions={
        <Button variant="primary" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Try again
        </Button>
      }
    />
  );
}

/** "Request ID req_…" in mono, with a button that copies it for a bug report. */
function RequestId({ id }: { id: string }) {
  const { copied, copy } = useCopy();
  const Icon = copied ? Check : Copy;
  const buttonLabel = copied ? "Request ID copied" : "Copy request ID";

  async function copyId() {
    await copy(id);
  }

  return (
    <p className="mt-1 flex items-center justify-center gap-1 text-small">
      Request ID <code className="font-mono text-text-fg">{id}</code>
      <button
        type="button"
        aria-label={buttonLabel}
        onClick={copyId}
        className="inline-flex size-6 items-center justify-center rounded-md hover:bg-state-hover"
      >
        <Icon size={14} aria-hidden="true" />
      </button>
    </p>
  );
}
