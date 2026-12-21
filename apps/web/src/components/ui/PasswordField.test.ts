import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement, type FormEvent } from "react";
import { describe, expect, it } from "vitest";
import { PasswordField } from "./PasswordField";

describe("PasswordField", () => {
  it("shows and hides the password, and keeps what was typed", async () => {
    const user = userEvent.setup();
    render(createElement(PasswordField, { label: "Password" }));
    const field = screen.getByLabelText("Password");
    await user.type(field, "secret-pass");
    expect(field).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));

    expect(field).toHaveAttribute("type", "text");
    expect(field).toHaveValue("secret-pass");

    await user.click(screen.getByRole("button", { name: "Hide password" }));

    expect(field).toHaveAttribute("type", "password");
  });

  it("hides the password again whenever its form is submitted", async () => {
    const user = userEvent.setup();
    function stay(event: FormEvent) {
      event.preventDefault();
    }
    render(
      createElement(
        "form",
        { onSubmit: stay },
        createElement(PasswordField, { label: "Password" }),
        createElement("button", { type: "submit" }, "Sign in"),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      screen.getByRole("button", { name: "Show password" }),
    ).toBeInTheDocument();
  });
});
