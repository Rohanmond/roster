import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test/renderApp";

describe("the route table", () => {
  it("sends home to the contacts", async () => {
    const { location } = renderApp("/");
    expect(
      await screen.findByRole("heading", { name: "All contacts" }),
    ).toBeInTheDocument();
    expect(location()).toBe("/contacts");
  });

  it("sends an unknown address to the contacts", async () => {
    const { location } = renderApp("/nowhere");
    await screen.findByRole("heading", { name: "All contacts" });
    expect(location()).toBe("/contacts");
  });

  it("shows sign-in at its own address", async () => {
    renderApp("/sign-in");
    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
  });
});
