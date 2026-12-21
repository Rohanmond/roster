import type { ComponentProps } from "react";
import { Link } from "react-router";

/** The design spec's four button styles, on its tokens. */
const variants = {
  primary:
    "bg-action-primary text-action-primary-fg shadow-sm hover:opacity-80 active:opacity-65",
  secondary:
    "bg-surface-default text-text-fg border border-border-default shadow-sm hover:border-border-strong hover:bg-state-pressed active:bg-border-default active:shadow-none",
  text: "text-text-fg hover:bg-state-pressed active:bg-border-default",
  danger:
    "bg-danger-fg text-action-primary-fg shadow-sm hover:opacity-80 active:opacity-65",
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
      className={buttonClasses(variant, block, className)}
    />
  );
}

/** Keep navigation as a real link, with the same sizing and contrast as a button. */
export function ButtonLink({
  variant = "secondary",
  className = "",
  ...rest
}: ComponentProps<typeof Link> & { variant?: keyof typeof variants }) {
  return (
    <Link {...rest} className={buttonClasses(variant, false, className)} />
  );
}

function buttonClasses(
  variant: keyof typeof variants,
  block: boolean,
  className: string,
) {
  return [
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-3 font-medium md:min-h-8",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    block ? "w-full" : "",
    className,
  ].join(" ");
}
