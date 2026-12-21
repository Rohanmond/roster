import type { ReactNode } from "react";

const iconTone = {
  neutral: "bg-surface-subtle text-text-muted",
  danger: "bg-danger-bg text-danger-fg",
} as const;

const titleStyle = {
  /** Bold body text, for "nothing matches" and "couldn't load". */
  plain: "font-semibold text-text-fg",
  /** Large serif, for a first-run screen such as "No contacts yet". */
  display: "font-serif text-4xl text-text-fg",
} as const;

/**
 * The Figma "States & overlays" block: centred in the results area, an icon
 * in a 40 px circle, a title, a muted line and small buttons under it.
 */
export function EmptyState({
  role,
  icon,
  tone = "neutral",
  title,
  titleVariant = "plain",
  description,
  actions,
}: {
  role: "status" | "alert";
  icon?: ReactNode;
  tone?: keyof typeof iconTone;
  title: string;
  titleVariant?: keyof typeof titleStyle;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  const iconCircle = icon && (
    <div
      aria-hidden="true"
      className={`mb-1 flex size-10 items-center justify-center rounded-full ${iconTone[tone]}`}
    >
      {icon}
    </div>
  );
  const descriptionLine = description && (
    <div className="max-w-sm text-text-muted">{description}</div>
  );
  const actionRow = actions && (
    <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>
  );

  return (
    <div
      role={role}
      className="flex flex-col items-center gap-1.5 px-6 py-16 text-center"
    >
      {iconCircle}
      <p className={`max-w-full wrap-anywhere ${titleStyle[titleVariant]}`}>
        {title}
      </p>
      {descriptionLine}
      {actionRow}
    </div>
  );
}
