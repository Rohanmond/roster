import type { ComponentProps } from "react";

/** The design spec's four button styles, on its tokens. */
const variants = {
  primary:
    "bg-action-primary text-action-primary-fg shadow-sm hover:opacity-90",
  secondary:
    "bg-surface-default text-text-fg border border-border-default shadow-sm hover:bg-state-hover",
  text: "text-text-fg hover:bg-state-hover",
  danger: "bg-danger-fg text-action-primary-fg shadow-sm hover:opacity-90",
};

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  /** Full width. */
  block?: boolean;
};

/**
 * 44 px tall on phones and 32 px from 768 px up, as the spec asks. Every native
 * button prop (onClick, disabled, aria-*) passes straight through.
 */
export function Button({
  variant = "secondary",
  type = "button",
  block = false,
  className = "",
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={[
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-3 font-medium md:min-h-8",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        block ? "w-full" : "",
        className,
      ].join(" ")}
    />
  );
}
