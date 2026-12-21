import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { setTheme, THEME_KEY } from "@/lib/theme";
import { ThemeSwitch } from "./ThemeSwitch";

afterEach(() => setTheme("system"));

describe("ThemeSwitch", () => {
  it("applies and remembers a pick, and System goes back to the device", async () => {
    const user = userEvent.setup();
    render(createElement(ThemeSwitch));
    const pressed = (name: string) =>
      screen.getByRole("button", { name }).getAttribute("aria-pressed");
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
});
