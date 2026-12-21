import { describe, expect, it } from "vitest";
import { pageTicked, selectedText, toggleOne, togglePage } from "./selection";

const ids = (...list: string[]) => new Set(list);

describe("toggleOne", () => {
  it("ticks and unticks a contact", () => {
    const on = toggleOne(ids(), "a");
    expect([...on.ids]).toEqual(["a"]);
    expect([...toggleOne(on.ids, "a").ids]).toEqual([]);
  });

  it("stops at the cap, but can always untick", () => {
    const full = ids("a", "b");
    expect(toggleOne(full, "c", 2)).toEqual({ ids: full, capped: true });
    expect([...toggleOne(full, "a", 2).ids]).toEqual(["b"]);
  });
});

describe("togglePage", () => {
  it("ticks the page and keeps other pages' ticks", () => {
    const next = togglePage(ids("x"), ["a", "b"], true);
    expect([...next.ids]).toEqual(["x", "a", "b"]);
    expect(next.capped).toBe(false);
  });

  it("fills up to the cap in page order and says so", () => {
    const next = togglePage(ids("x"), ["a", "b", "c"], true, 3);
    expect([...next.ids]).toEqual(["x", "a", "b"]);
    expect(next.capped).toBe(true);
  });

  it("unticks only this page", () => {
    expect([...togglePage(ids("x", "a"), ["a", "b"], false).ids]).toEqual([
      "x",
    ]);
  });
});

describe("pageTicked and selectedText", () => {
  it("reads none, some or all", () => {
    expect(pageTicked(ids(), ["a", "b"])).toBe("none");
    expect(pageTicked(ids("a"), ["a", "b"])).toBe("some");
    expect(pageTicked(ids("a", "b", "x"), ["a", "b"])).toBe("all");
  });

  it("counts in words", () => {
    expect(selectedText(1)).toBe("1 contact selected");
    expect(selectedText(10)).toBe("10 contacts selected");
  });
});
