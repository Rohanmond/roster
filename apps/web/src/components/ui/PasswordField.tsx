import { type ComponentProps, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { TextField } from "./TextField";

type PasswordFieldProps = Omit<ComponentProps<typeof TextField>, "type">;

/**
 * A TextField for passwords with a Show / Hide button at its right edge.
 * Showing only changes the input's type, so what was typed stays, and so do
 * paste, autocomplete and the form's registration.
 */
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? "Hide password" : "Show password";
  const Icon = visible ? EyeOff : Eye;

  function toggle() {
    setVisible((shown) => !shown);
  }

  const toggleButton = (
    <button
      type="button"
      aria-label={toggleLabel}
      title={toggleLabel}
      className="flex size-11 items-center justify-center rounded-md text-text-muted hover:text-text-fg md:size-8"
      onClick={toggle}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );

  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      trailing={toggleButton}
    />
  );
}
