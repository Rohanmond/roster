import { describe, expect, it } from "vitest";
import { HOME_PATH, safeReturnPath } from "./returnPath";

describe("safeReturnPath", () => {
  it.each([
    "/contacts",
    "/contacts?q=maya&tag=VIP",
    "/contacts/42?sort=name#activity",
  ])("keeps the in-app path %s", (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    ["missing", undefined],
    ["an array from ?redirect=a&redirect=b", ["/a", "/b"]],
    ["empty", ""],
    ["a full URL", "https://evil.example/contacts"],
    ["protocol-relative", "//evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a javascript: URL", "javascript:alert(1)"],
    ["a relative path", "contacts"],
    ["the sign-in page", "/sign-in?redirect=/contacts"],
    ["the sign-up page", "/sign-up"],
  ])("falls back to the contacts page for %s", (_label, raw) => {
    expect(safeReturnPath(raw)).toBe(HOME_PATH);
  });
});
