import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first and last name's first letters", () => {
    expect(initials("Maya Patel")).toBe("MP");
    expect(initials("  maya  de la cruz ")).toBe("MC");
  });

  it("copes with one name", () => {
    expect(initials("Maya")).toBe("M");
  });
});
