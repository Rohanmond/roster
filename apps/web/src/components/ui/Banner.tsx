import { AlertCircle, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const toneClass = {
  error: "bg-danger-bg text-danger-fg",
  warning: "bg-warning-bg text-warning-fg",
} as const;

const toneIcon = {
  error: AlertCircle,
  warning: TriangleAlert,
} as const;

/** role="alert" makes screen readers announce it the moment it appears. */
export function Banner({
  tone = "error",
  children,
}: {
  tone?: "error" | "warning";
  children: ReactNode;
}) {
  const Icon = toneIcon[tone];
  return (
    <div
      role="alert"
      className={`flex items-start gap-2 rounded-md px-3 py-2 ${toneClass[tone]}`}
    >
      <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
