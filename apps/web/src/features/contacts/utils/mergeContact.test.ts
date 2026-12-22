import type { ContactDetail, FieldChange } from "@roster/shared";
import { describe, expect, it } from "vitest";
import { toFormValues } from "./contactFormValues";
import { mergedChanges, mergeContact, withChanges } from "./mergeContact";
import { contact } from "@/test/fixtures";

const dana = { id: "u2", name: "Dana" };
const base: ContactDetail = contact({
  id: "c1",
  firstName: "Maya",
  lastName: "Patel",
  email: "maya@acme.io",
  phone: "(415) 555-0142",
  company: "Acme Inc.",
});

/** The latest contact: the base with the other person's edits on it. */
const latest = (edits: Partial<ContactDetail>): ContactDetail => ({
  ...base,
  ...edits,
  version: 2,
});

const change = (
  field: FieldChange["field"],
  from: string | null,
  to: string | null,
  at = "2026-12-21T10:00:00.000Z",
): FieldChange => ({ field, from, to, actor: dana, at });

/** My form: the base with my edits typed in. */
const mine = (edits: Partial<ReturnType<typeof toFormValues>>) => ({
  ...toFormValues(base),
  ...edits,
});

describe("mergeContact: one row of the merge table each (test 4)", () => {
  it("nobody changed it: nothing to do", () => {
    const merge = mergeContact(base, mine({}), latest({}), []);
    expect(merge).toEqual({ contested: [], kept: [], mine: {} });
  });

  it("only I changed it: keep mine", () => {
    const merge = mergeContact(
      base,
      mine({ company: "Globex" }),
      latest({}),
      [],
    );
    expect(merge.mine).toEqual({ company: "Globex" });
    expect(merge.contested).toEqual([]);
    expect(merge.kept).toEqual([]);
  });

  it("only they changed it: take theirs, and list it as kept, with who", () => {
    const merge = mergeContact(
      base,
      mine({}),
      latest({ phone: "(415) 555-0198" }),
      [change("phone", "(415) 555-0142", "(415) 555-0198")],
    );
    expect(merge.kept).toEqual([
      { field: "phone", value: "(415) 555-0198", by: dana },
    ]);
    expect(merge.mine).toEqual({});
    expect(merge.contested).toEqual([]);
  });

  it("both changed it to the same value: no conflict, nothing to send", () => {
    const edits = { company: "Globex" };
    const merge = mergeContact(base, mine(edits), latest(edits), [
      change("company", "Acme Inc.", "Globex"),
    ]);
    expect(merge).toEqual({ contested: [], kept: [], mine: {} });
  });

  it("both changed it to different values: I choose, with who and when", () => {
    const merge = mergeContact(
      base,
      mine({ company: "Acme Corporation" }),
      latest({ company: "Acme Holdings" }),
      [change("company", "Acme Inc.", "Acme Holdings")],
    );
    expect(merge.contested).toEqual([
      {
        field: "company",
        base: "Acme Inc.",
        mine: "Acme Corporation",
        theirs: "Acme Holdings",
        by: dana,
        at: "2026-12-21T10:00:00.000Z",
      },
    ]);
  });

  it("sorts several fields at once", () => {
    const merge = mergeContact(
      base,
      mine({ company: "Acme Corporation", email: "m@acmecorp.io" }),
      latest({ company: "Acme Holdings", phone: "(415) 555-0198" }),
      [
        change("company", "Acme Inc.", "Acme Holdings"),
        change("phone", "(415) 555-0142", "(415) 555-0198"),
      ],
    );
    expect(merge.contested.map((c) => c.field)).toEqual(["company"]);
    expect(merge.kept.map((k) => k.field)).toEqual(["phone"]);
    expect(merge.mine).toEqual({ email: "m@acmecorp.io" });
  });

  it("treats spaces and a blank like the API does", () => {
    const blank = { ...base, lastName: null };
    const merge = mergeContact(
      blank,
      { ...toFormValues(blank), firstName: " Maya ", lastName: "  " },
      { ...blank, version: 2 },
      [],
    );
    expect(merge).toEqual({ contested: [], kept: [], mine: {} });
  });

  it("names the latest change when a field changed twice", () => {
    const merge = mergeContact(
      base,
      mine({ company: "Mine" }),
      latest({ company: "C" }),
      [
        change("company", "B", "C", "2026-12-21T10:05:00.000Z"),
        change("company", "Acme Inc.", "B", "2026-12-21T10:00:00.000Z"),
      ],
    );
    expect(merge.contested[0]?.at).toBe("2026-12-21T10:05:00.000Z");
  });
});

describe("mergedChanges", () => {
  it("sends my one-sided changes and the picks, and leaves out what already matches", () => {
    const current = latest({
      company: "Acme Holdings",
      phone: "(415) 555-0198",
    });
    const merge = mergeContact(
      base,
      mine({ company: "Acme Corporation", email: "m@acmecorp.io" }),
      current,
      [change("company", "Acme Inc.", "Acme Holdings")],
    );
    expect(
      mergedChanges(merge, current, { company: "Acme Corporation" }),
    ).toEqual({
      company: "Acme Corporation",
      email: "m@acmecorp.io",
    });
    // Picking their value sends nothing for that field.
    expect(mergedChanges(merge, current, { company: "Acme Holdings" })).toEqual(
      {
        email: "m@acmecorp.io",
      },
    );
  });
});

describe("withChanges", () => {
  it("lays changes over the latest contact as form text", () => {
    const current = latest({ phone: "(415) 555-0198" });
    expect(withChanges(current, { lastName: null, email: "x@y.io" })).toEqual({
      firstName: "Maya",
      lastName: "",
      email: "x@y.io",
      phone: "(415) 555-0198",
      company: "Acme Inc.",
    });
  });
});
