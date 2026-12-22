import { describe, expect, it } from "vitest";
import {
  formatActivityTime,
  formatAgo,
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
  it("says contact for one, contacts otherwise, and + only above the cap", () => {
    expect(formatTotal({ value: 1, capped: false })).toBe("1 contact");
    expect(formatTotal({ value: 48, capped: false })).toBe("48 contacts");
    expect(formatTotal({ value: 5_000, capped: false })).toBe("5,000 contacts");
    expect(formatTotal({ value: 10_000, capped: false })).toBe("10,000 contacts");
    expect(formatTotal({ value: 10_000, capped: true })).toBe("10,000+ contacts");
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

describe("formatAgo", () => {
  const now = new Date("2026-12-21T12:00:00.000Z");

  it("counts minutes and hours, then falls back to the date", () => {
    expect(formatAgo("2026-12-21T11:59:40.000Z", now)).toBe("just now");
    expect(formatAgo("2026-12-21T11:58:00.000Z", now)).toBe("2 min ago");
    expect(formatAgo("2026-12-21T09:00:00.000Z", now)).toBe("3 hr ago");
    expect(formatAgo("2026-12-18T10:00:00.000Z", now)).toMatch(/Dec 18, 2026/);
  });
});
