import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiPath } from "@/api/paths";
import { contact, page } from "@/test/fixtures";
import { renderApp } from "@/test/renderApp";
import { API, server } from "@/test/server";

const LIST = `${API}${ApiPath.contacts.list}`;

beforeEach(() => {
  // A phone. setup.ts puts the width back after each test.
  window.innerWidth = 375;
  sessionStorage.clear();
  server.use(
    http.get(LIST, () =>
      HttpResponse.json(
        page([
          contact({
            firstName: "Maya",
            lastName: "Patel",
            email: "maya@acme.com",
            tags: [{ id: "t4", name: "VIP" }],
          }),
        ]),
      ),
    ),
  );
});

describe("the list on a phone", () => {
  it("shows cards, not a table, with the count and order above them", async () => {
    renderApp("/contacts");
    await screen.findByText("Maya Patel");
    const cards = screen.getByRole("list", { name: "Contacts" });
    expect(within(cards).getByText("Maya Patel")).toBeInTheDocument();
    expect(within(cards).getByText("maya@acme.com")).toBeInTheDocument();
    expect(within(cards).getByText("VIP")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("1 contact · Newest first")).toBeInTheDocument();
  });

  it("opens the quick views in a drawer, and closes it on a choice", async () => {
    const app = renderApp("/contacts");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Open menu" }));
    const drawer = screen.getByRole("navigation", { name: "Quick views" });
    await user.click(within(drawer).getByRole("link", { name: "VIP" }));

    await waitFor(() => expect(app.location()).toBe("/contacts?tag=VIP"));
    expect(
      screen.queryByRole("navigation", { name: "Quick views" }),
    ).not.toBeInTheDocument();
  });

  it("offers the sort in the filter panel, since there are no headers", async () => {
    const app = renderApp("/contacts");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Filter" }));
    await user.click(screen.getByRole("radio", { name: "Name A–Z" }));

    await waitFor(() => expect(app.location()).toBe("/contacts?sort=name"));
  });
});
