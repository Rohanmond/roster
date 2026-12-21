import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor, filterHash } from "./cursor.js";

const ID = "6f1c2a4e-8b3d-4c5e-9f00-112233445566";
const hash = filterHash({ sort: "created", dir: "desc", tags: [] });

describe("cursor", () => {
  it("round-trips the sort value and id", () => {
    const key = { value: "2026-12-20T09:00:00.123Z", id: ID };
    expect(decodeCursor(encodeCursor(key, hash), hash, "created")).toEqual(key);
  });

  it("refuses a cursor made for other filters", () => {
    const other = filterHash({ sort: "created", dir: "desc", tags: ["vip"] });
    const cursor = encodeCursor(
      { value: "2026-12-20T09:00:00.123Z", id: ID },
      other,
    );
    expect(() => decodeCursor(cursor, hash, "created")).toThrow();
  });

  it.each([
    ["not base64 JSON", "not-a-cursor"],
    [
      "missing id",
      Buffer.from(JSON.stringify({ v: "x", f: "y" })).toString("base64url"),
    ],
  ])("refuses %s", (_label, cursor) => {
    expect(() => decodeCursor(cursor, hash, "created")).toThrow();
  });

  it.each([
    ["an impossible day (30 February)", "2026-02-30T10:00:00.000Z"],
    ["a date without a time", "2026-12-20"],
    ["a time without milliseconds", "2026-12-20T09:00:00Z"],
  ])("refuses a created cursor with %s", (_label, value) => {
    const cursor = encodeCursor({ value, id: ID }, hash);
    expect(() => decodeCursor(cursor, hash, "created")).toThrow();
  });

  it("refuses a created cursor whose value is not a date", () => {
    const cursor = encodeCursor({ value: "smith", id: ID }, hash);
    expect(() => decodeCursor(cursor, hash, "created")).toThrow();
  });
});
