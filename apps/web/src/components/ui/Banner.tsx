import type { ReactNode } from "react";

const toneClass = {
  error: "bg-danger-bg text-danger-fg",
  warning: "bg-warning-bg text-warning-fg",
} as const;

/** role="alert" makes screen readers announce it the moment it appears. */
export function Banner({
  tone = "error",
  children,
}: {
  tone?: "error" | "warning";
  children: ReactNode;
}) {
  return (
    <div role="alert" className={`rounded-md px-3 py-2 ${toneClass[tone]}`}>
      {children}
    </div>
  );
}
