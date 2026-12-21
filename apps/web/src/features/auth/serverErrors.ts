import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/**
 * The API's per-field messages (a 400's `fieldErrors`), under their fields.
 * Only fields this form shows count: a key such as "_" (the whole body) or a
 * field the form does not have would set an error nobody can see.
 *
 * Returns false when nothing landed on a field, so the caller shows its banner
 * instead and the user is never left with a silent failure. `focusFirst` moves
 * focus to the first field that got an error.
 */
export function showServerFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string>,
  fields: readonly Path<T>[],
  focusFirst = false,
): boolean {
  let shown = false;
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (!fields.includes(field as Path<T>)) continue;
    const error = { type: "server", message };
    if (focusFirst && !shown) {
      setError(field as Path<T>, error, { shouldFocus: true });
    } else {
      setError(field as Path<T>, error);
    }
    shown = true;
  }
  return shown;
}
