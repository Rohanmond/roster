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
}: {
  failure: Failure;
  onRetry: () => void;
}) {
  return (
    <Banner>
      <p>{failureText[failure]}</p>
      <button type="button" className="font-medium underline" onClick={onRetry}>
        Try again
      </button>
    </Banner>
  );
}
