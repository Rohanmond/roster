/** Digits, spaces and + - ( ) . only: someone typed a phone number. */
const PHONE_ONLY = /^[\d\s+\-().]+$/;

/**
 * Turns what the user typed into a LIKE pattern for `search_text`.
 *
 * - Phone-shaped input is reduced to digits, because `search_text` stores the
 *   phone as digits only. So `(415) 555` finds `+1 (415) 555-0123`.
 * - `\`, `%` and `_` are escaped, so they match themselves. The query uses
 *   `ESCAPE '\'` to match.
 */
export function toSearchPattern(raw: string): string {
  let term = raw.trim().toLowerCase();
  if (PHONE_ONLY.test(term) && /\d/.test(term)) {
    term = term.replace(/\D/g, "");
  }
  const escaped = term.replace(/[\\%_]/g, (char) => `\\${char}`);
  return `%${escaped}%`;
}

/** `ac` becomes `ac%`, with `\`, `%` and `_` escaped so they match themselves. */
export function toPrefixPattern(raw: string): string {
  const escaped = raw
    .trim()
    .toLowerCase()
    .replace(/[\\%_]/g, (char) => `\\${char}`);
  return `${escaped}%`;
}
