import { afterEach, describe, expect, it, vi } from "vitest";
import { applyTheme, parseTheme } from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("parseTheme", () => {
  it("keeps a valid pick, and follows the device for anything else", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme(null)).toBe("system");
    expect(parseTheme("purple")).toBe("system");
  });
});

describe("getTheme", () => {
  it("follows the device when even reading localStorage throws", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const { getTheme } = await import("./theme");
    expect(getTheme()).toBe("system");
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
