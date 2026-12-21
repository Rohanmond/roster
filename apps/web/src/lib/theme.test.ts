import { describe, expect, it } from "vitest";
import { applyTheme, readTheme } from "./theme";

const storage = (value: string | null) => ({ getItem: () => value });

describe("readTheme", () => {
  it("returns the saved pick, and follows the device when nothing valid is saved", () => {
    expect(readTheme(storage("dark"))).toBe("dark");
    expect(readTheme(storage("light"))).toBe("light");
    expect(readTheme(storage(null))).toBe("system");
    expect(readTheme(storage("purple"))).toBe("system");
  });

  it("follows the device when storage throws", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readTheme(blocked)).toBe("system");
  });
});

describe("applyTheme", () => {
  it("forces a pick through data-theme, and removes it for system", () => {
    const root = document.createElement("html");
    applyTheme("dark", root);
    expect(root.dataset.theme).toBe("dark");
    applyTheme("system", root);
    expect(root.dataset.theme).toBeUndefined();
  });
});
