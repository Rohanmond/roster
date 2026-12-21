import { describe, expect, it } from "vitest";
import { avatarTone, tagTone } from "./tones";

describe("avatarTone", () => {
  it("always gives one contact the same tone", () => {
    expect(avatarTone("abc-123")).toBe(avatarTone("abc-123"));
  });
});

describe("tagTone", () => {
  it("gives the seed tags their own tone, whatever the case", () => {
    expect(tagTone("VIP")).toBe("vip");
    expect(tagTone("lead")).toBe("lead");
  });

  it("gives any other tag the neutral tone", () => {
    expect(tagTone("Partner")).toBe("other");
  });
});
