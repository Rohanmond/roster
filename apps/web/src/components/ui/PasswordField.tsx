import { type ComponentProps, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { TextField } from "./TextField";

type PasswordFieldProps = Omit<ComponentProps<typeof TextField>, "type">;

/**
 * A TextField for passwords with a Show / Hide button at its right edge.
 * Showing only changes the input's type, so what was typed stays, and so do
 * paste, autocomplete and the form's registration. Every submit of the
 * surrounding form hides it again: a failed sign-in clears the field, and
 * the next password typed there must not appear in plain text.
 */
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  // A wrapper ref, so the form library keeps the input's own ref.
  const box = useRef<HTMLDivElement>(null);
  const toggleLabel = visible ? "Hide password" : "Show password";
  const Icon = visible ? EyeOff : Eye;

  // The form is outside this component, so listen on the DOM element.
  useEffect(() => {
    const form = box.current?.closest("form");
    if (!form) return;
    function hide() {
      setVisible(false);
    }
    form.addEventListener("submit", hide);
    return () => form.removeEventListener("submit", hide);
  }, []);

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
    <div ref={box}>
      <TextField
        {...props}
        type={visible ? "text" : "password"}
        trailing={toggleButton}
      />
    </div>
  );
}
