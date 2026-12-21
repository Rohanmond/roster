import { Banner } from "@/components/ui/Banner";

/** Why a save failed, when the answer is not a field's error. */
export type Failure = "network" | "server";

const failureText: Record<Failure, string> = {
  network: "Couldn’t save changes. Network error. Your edits are still here.",
  server:
    "Couldn’t save changes. Something went wrong on our side. Your edits are still here.",
};

/** The save-failed banner, with **Try again**. The draft is never touched. */
export function SaveFailureBanner({
  failure,
  onRetry,
  retryDisabled = false,
}: {
  failure: Failure;
  onRetry: () => void;
  /** Off while a save runs, or while the answers can't be saved. */
  retryDisabled?: boolean;
}) {
  return (
    <Banner>
      <p>{failureText[failure]}</p>
      <button
        type="button"
        className="font-medium underline disabled:cursor-not-allowed disabled:opacity-50"
        disabled={retryDisabled}
        onClick={onRetry}
      >
        Try again
      </button>
    </Banner>
  );
}
