import type { ReactNode } from "react";

/** role="alert" makes screen readers announce it the moment it appears. */
export function Banner({
  tone = "error",
  children,
}: {
  tone?: "error" | "warning";
  children: ReactNode;
}) {
  return (
    <div
      role="alert"
      className={`rounded-md px-3 py-2 ${
        tone === "error"
          ? "bg-danger-bg text-danger-fg"
          : "bg-warning-bg text-warning-fg"
      }`}
    >
      {children}
    </div>
  );
}
