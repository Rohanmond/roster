import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/**
 * The API's per-field messages (a 400's `fieldErrors`), under their fields.
 * Only fields this form shows count: a key such as "_" (the whole body) or a
 * field the form does not have would set an error nobody can see.
 *
 * Returns false when nothing landed on a field, so the caller shows its banner
 * instead and the user is never left with a silent failure.
 */
export function showServerFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string>,
  fields: readonly Path<T>[],
): boolean {
  let shown = false;
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (!fields.includes(field as Path<T>)) continue;
    setError(field as Path<T>, { type: "server", message });
    shown = true;
  }
  return shown;
}
