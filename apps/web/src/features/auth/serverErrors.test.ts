import { describe, expect, it, vi } from "vitest";
import { showServerFieldErrors } from "./serverErrors";

describe("showServerFieldErrors", () => {
  it("puts each known field's message on that field", () => {
    const setError = vi.fn();
    const shown = showServerFieldErrors(
      setError,
      { email: "Taken", password: "Too short" },
      ["email", "password"],
    );
    expect(shown).toBe(true);
    expect(setError).toHaveBeenCalledWith("email", {
      type: "server",
      message: "Taken",
    });
    expect(setError).toHaveBeenCalledTimes(2);
  });

  it("ignores keys the form does not have, and says nothing landed", () => {
    const setError = vi.fn();
    expect(showServerFieldErrors(setError, { _: "Bad body" }, ["email"])).toBe(
      false,
    );
    expect(setError).not.toHaveBeenCalled();
  });
});
