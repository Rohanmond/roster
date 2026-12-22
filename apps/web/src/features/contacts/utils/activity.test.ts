import type { ActivityItem } from "@roster/shared";
import { describe, expect, it } from "vitest";
import { describeActivity } from "./activity";

const base = {
  id: "1",
  contactVersion: 2,
  actor: { id: "u2", name: "Dana" },
  createdAt: "2026-12-21T10:42:00.000Z",
};

describe("describeActivity", () => {
  it("names the other person and counts the fields, with blank for empty", () => {
    const item: ActivityItem = {
      ...base,
      type: "CONTACT_UPDATED",
      payload: {
        changes: {
          email: { from: "maya@acme.io", to: "maya.patel@acme.io" },
          company: { from: null, to: "Acme Inc." },
        },
      },
    };
    expect(describeActivity(item, "u1")).toEqual({
      who: "Dana",
      what: "updated 2 fields",
      tagName: null,
      lines: [
        {
          field: "email",
          label: "Email",
          from: "maya@acme.io",
          to: "maya.patel@acme.io",
        },
        { field: "company", label: "Company", from: "blank", to: "Acme Inc." },
      ],
    });
  });

  it("says You for the signed-in person, and names the tag", () => {
    const item: ActivityItem = {
      ...base,
      contactVersion: null,
      actor: { id: "u1", name: "Rohan" },
      type: "TAG_REMOVED",
      payload: { tagId: "t1", tagName: "Prospect" },
    };
    expect(describeActivity(item, "u1")).toMatchObject({
      who: "You",
      what: "removed a tag",
      tagName: "Prospect",
    });
  });
});
