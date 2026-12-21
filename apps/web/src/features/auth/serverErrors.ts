import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/** The API's per-field messages (a 400's `fieldErrors`), under their fields. */
export function showServerFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string>,
) {
  for (const [field, message] of Object.entries(fieldErrors)) {
    setError(field as Path<T>, { type: "server", message });
  }
}
