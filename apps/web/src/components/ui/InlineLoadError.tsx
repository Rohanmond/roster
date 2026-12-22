import type { ReactNode } from "react";

const toneClass = {
  error: "text-danger-fg",
  // For help the user can do without, where red would say a field is wrong.
  muted: "text-small text-text-muted",
} as const;

/** One line for a list that did not load, with Try again beside it. */
export function InlineLoadError({
  tone = "error",
  onRetry,
  children,
}: {
  tone?: keyof typeof toneClass;
  onRetry: () => void;
  children: ReactNode;
}) {
  const retryTone = tone === "muted" ? "text-text-fg" : "";
  return (
    <p
      role="alert"
      className={`flex flex-wrap items-center gap-x-2 ${toneClass[tone]}`}
    >
      {children}
      <button
        type="button"
        className={`min-h-11 font-medium underline md:min-h-0 ${retryTone}`}
        onClick={onRetry}
      >
        Try again
      </button>
    </p>
  );
}
