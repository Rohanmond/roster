import { describe, expect, it } from "vitest";
import { formatDate, formatTotal, fullName } from "./format";

describe("formatDate", () => {
  it("writes the spec's short date", () => {
    expect(formatDate("2026-12-18T10:00:00.000Z")).toBe("Dec 18, 2026");
  });
});

describe("formatTotal", () => {
  it("says contact for one, contacts otherwise, and + at the cap", () => {
    expect(formatTotal({ value: 1, capped: false })).toBe("1 contact");
    expect(formatTotal({ value: 48, capped: false })).toBe("48 contacts");
    expect(formatTotal({ value: 1000, capped: true })).toBe("1,000+ contacts");
  });
});

describe("fullName", () => {
  it("joins first and last, and copes with no last name", () => {
    expect(fullName({ firstName: "Maya", lastName: "Patel" })).toBe(
      "Maya Patel",
    );
    expect(fullName({ firstName: "Maya", lastName: null })).toBe("Maya");
  });
});
