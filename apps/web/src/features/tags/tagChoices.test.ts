import { describe, expect, it } from "vitest";
import { RequestError } from "@/api/client";
import { tags } from "@/test/fixtures";
import { bulkResultMessage, tagFailureMessage, tagOptions } from "./tagChoices";

describe("tagOptions", () => {
  it("lists every tag for an empty search, and offers no create", () => {
    expect(tagOptions(tags, "  ")).toEqual({ matches: tags, createName: null });
  });

  it("matches anywhere in the name, ignoring letter case", () => {
    const { matches } = tagOptions(tags, "ea");
    expect(matches.map((t) => t.name)).toEqual(["Lead"]);
  });

  it("leaves out the contact's own tags", () => {
    const { matches } = tagOptions(tags, "", new Set(["t1", "t4"]));
    expect(matches.map((t) => t.name)).toEqual(["Lead", "Prospect"]);
  });

  it("offers to create a new name, trimmed, but not one that exists in any case", () => {
    expect(tagOptions(tags, " Partner ").createName).toBe("Partner");
    expect(tagOptions(tags, "vip").createName).toBeNull();
    // Still not offered when the contact already has it and it is hidden.
    expect(tagOptions(tags, "VIP", new Set(["t4"])).createName).toBeNull();
    expect(tagOptions(tags, "x".repeat(25)).createName).toBe("x".repeat(25));
    expect(tagOptions(tags, "x".repeat(26)).createName).toBeNull();
  });
});

describe("bulkResultMessage", () => {
  it("uses the design spec's wording, with counts", () => {
    expect(
      bulkResultMessage("VIP", { applied: 9, alreadyTagged: 3, notFound: 0 }),
    ).toBe("Added VIP to 9 contacts. 3 already had it.");
  });

  it("handles one, none already tagged, and missing contacts", () => {
    expect(
      bulkResultMessage("Lead", { applied: 1, alreadyTagged: 0, notFound: 1 }),
    ).toBe("Added Lead to 1 contact. 1 contact no longer exists.");
    expect(
      bulkResultMessage("Lead", { applied: 0, alreadyTagged: 2, notFound: 3 }),
    ).toBe(
      "Added Lead to 0 contacts. 2 already had it. 3 contacts no longer exist.",
    );
  });
});

describe("tagFailureMessage", () => {
  it("names the kind of failure and the request ID, never the server's text", () => {
    expect(tagFailureMessage("add", new RequestError(0, {}))).toBe(
      "Couldn’t add tag. Network error.",
    );
    const server = new RequestError(500, {
      code: "INTERNAL",
      message: "boom",
      requestId: "r-42",
    });
    expect(tagFailureMessage("remove", server)).toBe(
      "Couldn’t remove tag. Something went wrong on our side. Request ID r-42.",
    );
  });
});
