import { type ComponentProps, type ReactNode, useId } from "react";

type TextFieldProps = ComponentProps<"input"> & {
  label: string;
  /** Shown under the field until there is an error. */
  hint?: string;
  error?: string;
  /** Richer content for the error line, such as a link. Shown only with `error`. */
  errorContent?: ReactNode;
  /** A small button inside the field's right edge, such as Show password. */
  trailing?: ReactNode;
};

/** The field style from the design spec. Shared by every text input in the app. */
export const inputClass =
  "min-h-11 w-full rounded-md border bg-surface-default px-3 text-base text-text-fg placeholder:text-text-faint focus-visible:border-2 focus-visible:border-accent-default focus-visible:outline-none md:min-h-8 md:text-body";

/**
 * A label, the field and one help line. Every other prop (name, onChange,
 * onBlur, ref) goes to the field, so `{...register("email")}` from React Hook
 * Form just works. In React 19 `ref` is an ordinary prop: no forwardRef.
 */
export function TextField({
  label,
  hint,
  error,
  errorContent,
  trailing,
  type = "text",
  ...field
}: TextFieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  // The error replaces the hint, and the field points at whichever shows.
  const helpLine = error ? (errorContent ?? error) : hint;
  const helpClass = error ? "text-danger-fg" : "text-text-muted";
  const borderClass = error ? "border-danger-fg" : "border-border-strong";
  // Room on the right so typed text never runs under the trailing button.
  const roomClass = trailing ? "pr-11 md:pr-9" : "";
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          {...field}
          id={id}
          type={type}
          aria-invalid={error ? true : undefined}
          aria-describedby={helpLine ? helpId : undefined}
          className={`${inputClass} ${borderClass} ${roomClass}`}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-0 flex items-center">
            {trailing}
          </div>
        )}
      </div>
      {helpLine && (
        <p id={helpId} className={`text-small ${helpClass}`}>
          {helpLine}
        </p>
      )}
    </div>
  );
}
