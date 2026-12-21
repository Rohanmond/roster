import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setTheme, THEME_KEY } from "@/lib/theme";
import { ThemeSwitch } from "./ThemeSwitch";

afterEach(() => {
  vi.restoreAllMocks();
  setTheme("system");
});

const pressed = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("ThemeSwitch", () => {
  it("applies and remembers a pick, and System goes back to the device", async () => {
    const user = userEvent.setup();
    render(createElement(ThemeSwitch));
    expect(pressed("System")).toBe("true");

    await user.click(screen.getByRole("button", { name: "Dark" }));

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(pressed("Dark")).toBe("true");
    expect(pressed("System")).toBe("false");

    await user.click(screen.getByRole("button", { name: "System" }));

    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(pressed("System")).toBe("true");
  });

  it("still shows the pick when storage refuses to save it", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const user = userEvent.setup();
    render(createElement(ThemeSwitch));

    await user.click(screen.getByRole("button", { name: "Dark" }));

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(pressed("Dark")).toBe("true");
  });

  it("follows a pick made in another tab", () => {
    render(createElement(ThemeSwitch));

    act(() => {
      localStorage.setItem(THEME_KEY, "light");
      window.dispatchEvent(
        new StorageEvent("storage", { key: THEME_KEY, newValue: "light" }),
      );
    });

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(pressed("Light")).toBe("true");
  });
});
