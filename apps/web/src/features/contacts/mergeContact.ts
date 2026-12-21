import {
  type Actor,
  CONTACT_FIELDS,
  contactFormSchema,
  type ContactDetail,
  type ContactField,
  type FieldChange,
  type UpdateContactInput,
  type VersionConflict,
} from "@roster/shared";
import {
  type ContactFormValues,
  FIELD_LABELS,
  joinList,
  normalizeText,
  toFormValues,
} from "./contactFormValues";

/** A field both people changed, to different values. The person chooses. */
export interface Contested {
  field: ContactField;
  /** What the field held when Edit was clicked. */
  base: string | null;
  mine: string | null;
  theirs: string | null;
  /** Who made the other change, and when, from the 412's `changes`. */
  by: Actor | null;
  at: string | null;
}

/** A field only the other person changed: taken as it is, and listed. */
export interface Kept {
  field: ContactField;
  value: string | null;
  by: Actor | null;
}

export interface Merge {
  contested: Contested[];
  kept: Kept[];
  /** Fields only I changed: my value stays. */
  mine: UpdateContactInput;
}

/** Who last changed `field` after the base version, and when. */
function lastChange(changes: FieldChange[], field: ContactField) {
  return changes
    .filter((change) => change.field === field)
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
}

/**
 * Compares each field three ways: `base` (the contact when Edit was clicked),
 * `mine` (the form) and `current` (the latest from the server, in the 412).
 *
 * | Changed by             | Result                         |
 * | ---------------------- | ------------------------------ |
 * | Nobody                 | nothing to do                  |
 * | Only me                | keep mine                      |
 * | Only them              | take theirs, listed as kept    |
 * | Both, same value       | no conflict                    |
 * | Both, different values | I choose                       |
 *
 * Plain data in and out, so every row is a unit test.
 */
export function mergeContact(
  base: ContactDetail,
  mine: ContactFormValues,
  current: ContactDetail,
  changes: FieldChange[],
): Merge {
  const merge: Merge = { contested: [], kept: [], mine: {} };
  for (const field of CONTACT_FIELDS) {
    const before = base[field] ?? null;
    const mineValue = normalizeText(mine[field]);
    const theirs = current[field] ?? null;
    const iChanged = mineValue !== before;
    const theyChanged = theirs !== before;
    const change = lastChange(changes, field);
    const by = change?.actor ?? null;

    if (iChanged && theyChanged && mineValue !== theirs) {
      merge.contested.push({
        field,
        base: before,
        mine: mineValue,
        theirs,
        by,
        at: change?.at ?? null,
      });
    } else if (theyChanged && !iChanged) {
      merge.kept.push({ field, value: theirs, by });
    } else if (iChanged && !theyChanged) {
      merge.mine = { ...merge.mine, [field]: mineValue };
    }
  }
  return merge;
}

/**
 * What to send once every contested field has an answer: my one-sided
 * changes and the picks, minus anything that already equals the latest
 * contact. `picks` holds the chosen value for each contested field.
 */
export function mergedChanges(
  merge: Merge,
  current: ContactDetail,
  picks: Partial<Record<ContactField, string | null>>,
): UpdateContactInput {
  const wanted: Record<string, string | null> = { ...merge.mine, ...picks };
  const changes: Record<string, string | null> = {};
  for (const field of CONTACT_FIELDS) {
    const value = wanted[field];
    if (value !== undefined && value !== (current[field] ?? null)) {
      changes[field] = value;
    }
  }
  return changes as UpdateContactInput;
}

/** The latest contact with `changes` laid over it, as form text. */
export function withChanges(
  current: ContactDetail,
  changes: UpdateContactInput,
): ContactFormValues {
  const values = toFormValues(current);
  for (const field of CONTACT_FIELDS) {
    const value = changes[field];
    if (value !== undefined) values[field] = value ?? "";
  }
  return values;
}

/** One 412 being reviewed: the contact at Edit, my draft, and the latest. */
export interface ConflictState {
  base: ContactDetail;
  mine: ContactFormValues;
  theirs: VersionConflict;
}

export type Checked =
  | { ok: true; value: string | null }
  | { ok: false; message: string };

/**
 * A value typed in "Enter a different value", checked with the form's own
 * rules for that field. A valid blank is `null`, except for first name.
 */
export function checkValue(field: ContactField, text: string): Checked {
  const result = contactFormSchema.shape[field].safeParse(text);
  if (result.success) return { ok: true, value: result.data };
  return {
    ok: false,
    message: result.error.issues[0]?.message ?? "Enter a valid value",
  };
}

/** The names of the other people who changed the contact since the base. */
export function otherNames(changes: FieldChange[], meId: string): string[] {
  const names = changes
    .filter((change) => change.actor.id !== meId)
    .map((change) => change.actor.name);
  return [...new Set(names)];
}

/** The banner's two lines, from the design spec's copy table. */
export function conflictCopy(
  changes: FieldChange[],
  meId: string,
  contested: boolean,
): { title: string; body: string } {
  const others = otherNames(changes, meId);
  const mineOnly = changes.length > 0 && others.length === 0;
  const title = mineOnly
    ? "You updated this contact in another tab."
    : `${others.length > 0 ? joinList(others) : "Someone"} updated this contact while you were editing.`;
  const twice = mineOnly ? "changed twice" : "both changed";
  const body = contested
    ? `Your draft is safe. Choose what to keep for the fields you ${twice}.`
    : "Your draft is safe. Nothing you changed clashes, so we merged both.";
  return { title, body };
}

/** "Dana’s update to Phone", or "Dana’s update to Phone and Sam’s update to Email". */
export function describeKept(kept: Kept[]): string {
  const byName = new Map<string, string[]>();
  for (const { field, by } of kept) {
    const name = by?.name ?? "Someone";
    byName.set(name, [...(byName.get(name) ?? []), FIELD_LABELS[field]]);
  }
  return joinList(
    [...byName].map(
      ([name, labels]) => `${name}’s update to ${joinList(labels)}`,
    ),
  );
}

/** The toast after a merged save. */
export function mergedToast(kept: Kept[]): string {
  if (kept.length === 0) return "Changes saved.";
  return `Changes saved. We also kept ${describeKept(kept)}.`;
}

/** How one contested field was answered: mine, theirs, or a typed value. */
export type Pick =
  | { kind: "mine" }
  | { kind: "theirs" }
  | { kind: "custom"; text: string };

/** The value a pick stands for, or why a typed one is not allowed yet. */
export function pickValue(contested: Contested, pick: Pick): Checked {
  if (pick.kind === "mine") return { ok: true, value: contested.mine };
  if (pick.kind === "theirs") return { ok: true, value: contested.theirs };
  return checkValue(contested.field, pick.text);
}
