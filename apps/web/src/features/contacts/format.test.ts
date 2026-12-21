import { describe, expect, it } from "vitest";
import {
  formatActivityTime,
  formatDate,
  formatDateTime,
  formatTotal,
  fullName,
} from "./format";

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

describe("formatDateTime and formatActivityTime", () => {
  // Built from local parts, so the test reads the same in every time zone.
  const now = new Date(2026, 11, 21, 15, 0);
  const today = new Date(2026, 11, 21, 10, 42).toISOString();
  const earlier = new Date(2026, 11, 18, 9, 5).toISOString();

  it("says Today for today, and the date otherwise", () => {
    expect(formatDateTime(today, now)).toBe("Today, 10:42 AM");
    expect(formatDateTime(earlier, now)).toBe("Dec 18, 2026, 9:05 AM");
  });

  it("shows only the time for today's activity, and only the date before", () => {
    expect(formatActivityTime(today, now)).toBe("10:42 AM");
    expect(formatActivityTime(earlier, now)).toBe("Dec 18, 2026");
  });
});
