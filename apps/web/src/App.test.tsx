import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { ApiPath } from "@/api/paths";
import { renderApp } from "@/test/renderApp";
import { API, server } from "@/test/server";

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

  it("shows sign-in to a signed-out visitor", async () => {
    server.use(
      http.get(`${API}${ApiPath.auth.me}`, () =>
        HttpResponse.json(
          { code: "UNAUTHENTICATED", message: "Sign in." },
          { status: 401 },
        ),
      ),
    );
    renderApp("/sign-in");
    expect(
      await screen.findByRole("heading", { name: "Sign in to Roster" }),
    ).toBeInTheDocument();
  });
});
