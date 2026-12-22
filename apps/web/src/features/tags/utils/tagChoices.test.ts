import { describe, expect, it } from "vitest";
import { RequestError } from "@/api/client";
import { tags } from "@/test/fixtures";
import {
  bulkRemoveFailure,
  bulkRemoveMessage,
  bulkResultMessage,
  removableTags,
  tagFailureMessage,
  tagOptions,
} from "./tagChoices";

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

describe("removableTags", () => {
  it("offers only tags in use, and never Create", () => {
    const all = tags.map((tag) => ({ ...tag, unused: tag.name === "Lead" }));
    const names = (text: string) =>
      removableTags(all, text).matches.map((tag) => tag.name);
    expect(names("")).toEqual(["Customer", "Prospect", "VIP"]);
    expect(names(" vi ")).toEqual(["VIP"]);
    expect(names("lead")).toEqual([]);
    expect(removableTags(all, "Partner").createName).toBeNull();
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

describe("bulkRemoveMessage", () => {
  it("uses the design's two lines, with counts", () => {
    expect(
      bulkRemoveMessage("VIP", { removed: 3, notTagged: 7, notFound: 0 }),
    ).toEqual({
      title: "Removed VIP from 3 contacts",
      detail: "7 selected contacts didn’t have VIP.",
    });
  });

  it("handles one, missing contacts, and nothing to add", () => {
    expect(
      bulkRemoveMessage("VIP", { removed: 1, notTagged: 1, notFound: 1 }),
    ).toEqual({
      title: "Removed VIP from 1 contact",
      detail:
        "1 selected contact didn’t have VIP. 1 contact no longer exists.",
    });
    expect(
      bulkRemoveMessage("VIP", { removed: 2, notTagged: 0, notFound: 0 }),
    ).toEqual({ title: "Removed VIP from 2 contacts", detail: undefined });
  });
});

describe("bulkRemoveFailure", () => {
  it("names the tag and the request ID when the API refused", () => {
    const server = new RequestError(500, { code: "INTERNAL", requestId: "r-9" });
    expect(bulkRemoveFailure("VIP", server)).toEqual({
      title: "Couldn’t remove VIP. Try again.",
      detail: "Your selection is still in place. Request ID r-9.",
    });
  });

  it("doesn’t claim it failed when the API never answered", () => {
    // Offline or timed out, and a proxy's own error page.
    for (const error of [new RequestError(0, {}), new RequestError(502, {})]) {
      expect(bulkRemoveFailure("VIP", error)).toEqual({
        title: "Couldn’t confirm VIP was removed.",
        detail:
          "No answer came back, so it may have worked. Trying again removes VIP from any of these contacts that have it now, even if someone just added it back.",
      });
    }
  });
});
