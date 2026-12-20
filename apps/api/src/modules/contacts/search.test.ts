import { describe, expect, it } from "vitest";
import { toSearchPattern } from "./search.js";

describe("toSearchPattern", () => {
  it("wraps the term for a contains match, trimmed and lowercased", () => {
    expect(toSearchPattern("  Maya ")).toBe("%maya%");
  });

  it.each([
    ["a_b", "%a\\_b%"],
    ["100%", "%100\\%%"],
    ["a\\b", "%a\\\\b%"],
  ])("escapes LIKE wildcards in %s", (input, expected) => {
    expect(toSearchPattern(input)).toBe(expected);
  });

  it.each([
    ["(415) 555", "%415555%"],
    ["+1 415-555-0123", "%14155550123%"],
    ["415.555", "%415555%"],
  ])("reduces the phone number %s to digits", (input, expected) => {
    expect(toSearchPattern(input)).toBe(expected);
  });

  it("leaves text that only contains some phone characters alone", () => {
    expect(toSearchPattern("o'brien-smith")).toBe("%o'brien-smith%");
    expect(toSearchPattern("maya2024")).toBe("%maya2024%");
  });

  it("does not strip phone punctuation that has no digits", () => {
    expect(toSearchPattern("--")).toBe("%--%");
  });
});
