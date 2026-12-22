import type { ActivityItem, ActivityPage } from "@roster/shared";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiPath } from "@/api/paths";
import { contact, page, rohan } from "@/test/fixtures";
import { renderApp } from "@/test/renderApp";
import { API, server } from "@/test/server";

const maya = contact({
  id: "c1",
  firstName: "Maya",
  lastName: "Patel",
  email: "maya.patel@acme.io",
  phone: "(415) 555-0142",
  company: "Acme Inc.",
  tags: [{ id: "t4", name: "VIP" }],
});

const edit: ActivityItem = {
  id: "a2",
  type: "CONTACT_UPDATED",
  payload: {
    changes: { email: { from: "maya@acme.io", to: "maya.patel@acme.io" } },
  },
  contactVersion: 2,
  actor: { id: "u2", name: "Dana" },
  createdAt: "2026-12-18T10:42:00.000Z",
};

const tagAdded: ActivityItem = {
  id: "a1",
  type: "TAG_ADDED",
  payload: { tagId: "t4", tagName: "VIP" },
  contactVersion: null,
  actor: { id: rohan.id, name: rohan.name },
  createdAt: "2026-12-17T09:35:00.000Z",
};

function activityReturns(pages: Record<string, ActivityPage>) {
  server.use(
    http.get(`${API}${ApiPath.contacts.list}/:id/activity`, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get("cursor") ?? "";
      return HttpResponse.json(
        pages[cursor] ?? { items: [], nextCursor: null },
      );
    }),
  );
}

beforeEach(() => {
  sessionStorage.clear();
  window.innerWidth = 1440;
  server.use(
    http.get(`${API}${ApiPath.contacts.list}`, () =>
      HttpResponse.json(page([maya])),
    ),
    http.get(`${API}${ApiPath.contacts.list}/:id`, ({ params }) =>
      params["id"] === "c1"
        ? HttpResponse.json(maya)
        : HttpResponse.json(
            { code: "NOT_FOUND", message: "No such contact." },
            { status: 404 },
          ),
    ),
  );
  activityReturns({ "": { items: [edit, tagAdded], nextCursor: null } });
});

describe("the contact panel (R7)", () => {
  it("opens from the name, keeps the list's query, and closes back to it", async () => {
    const app = renderApp("/contacts?tag=VIP");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("link", { name: "Maya Patel" }));
    await waitFor(() => expect(app.location()).toBe("/contacts/c1?tag=VIP"));

    const panel = screen.getByRole("region", { name: "Contact details" });
    const heading = await within(panel).findByRole("heading", {
      name: "Maya Patel",
    });
    expect(heading).toHaveFocus();
    expect(within(panel).getAllByText("maya.patel@acme.io")).not.toHaveLength(
      0,
    );
    expect(within(panel).getByText("(415) 555-0142")).toBeInTheDocument();
    expect(within(panel).getAllByText("Acme Inc.")).toHaveLength(2); // under the name, and as a field
    // The open row is marked, and Email and Phone leave the table.
    expect(screen.getByRole("row", { current: true })).toHaveTextContent(
      "Maya Patel",
    );
    expect(
      screen.queryByRole("columnheader", { name: "Email" }),
    ).not.toBeInTheDocument();

    await user.click(
      within(panel).getByRole("link", { name: "Close contact" }),
    );
    await waitFor(() => expect(app.location()).toBe("/contacts?tag=VIP"));
  });

  it("copies a newer contact into its list row, so the two never disagree", async () => {
    server.use(
      http.get(`${API}${ApiPath.contacts.list}/:id`, () =>
        HttpResponse.json({ ...maya, firstName: "Mayan", version: 2 }),
      ),
    );
    renderApp("/contacts");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("link", { name: "Maya Patel" }));

    await screen.findByRole("heading", { name: "Mayan Patel" });
    expect(
      await screen.findByRole("link", { name: "Mayan Patel" }),
    ).toBeInTheDocument();
  });

  it("closes on Esc", async () => {
    const app = renderApp("/contacts/c1");
    await screen.findByRole("heading", { name: "Maya Patel" });
    await userEvent.setup().keyboard("{Escape}");
    await waitFor(() => expect(app.location()).toBe("/contacts"));
  });

  it.each(["nope", "companies", "COMPANIES"])(
    "returns from missing contact %s to the same view",
    async (id) => {
      const app = renderApp("/contacts/" + id + "?tag=VIP&cursor=second");
      expect(
        await screen.findByText("This contact doesn’t exist."),
      ).toBeVisible();
      const back = screen.getByRole("link", { name: "Back to contacts" });
      await userEvent.setup().click(back);
      await waitFor(() =>
        expect(app.location()).toBe("/contacts?tag=VIP&cursor=second"),
      );
    },
  );

  it("says “doesn’t exist” when a contact seen earlier is gone, not the cached copy", async () => {
    let gone = false;
    server.use(
      http.get(`${API}${ApiPath.contacts.list}/:id`, () =>
        gone
          ? HttpResponse.json(
              { code: "NOT_FOUND", message: "No such contact." },
              { status: 404 },
            )
          : HttpResponse.json(maya),
      ),
    );
    renderApp("/contacts");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("link", { name: "Maya Patel" }));
    await screen.findByRole("heading", { name: "Maya Patel" });
    await user.click(screen.getByRole("link", { name: "Close contact" }));

    gone = true;
    await user.click(await screen.findByRole("link", { name: "Maya Patel" }));
    expect(
      await screen.findByText("This contact doesn’t exist."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Maya Patel" })).toBeNull();
  });

  it("is a dialog over the list between 768 and 1279 px", async () => {
    window.innerWidth = 1024;
    renderApp("/contacts/c1");
    expect(
      await screen.findByRole("dialog", { name: "Contact details" }),
    ).toBeInTheDocument();
    // The table keeps every column, since the panel is over it.
    await screen.findByRole("row", { name: /Maya Patel/ });
    expect(
      screen.getByRole("columnheader", { name: "Email" }),
    ).toBeInTheDocument();
  });

  it("is its own page with a Back button under 768 px", async () => {
    window.innerWidth = 375;
    const app = renderApp("/contacts/c1?q=maya");
    await screen.findByRole("heading", { name: "Maya Patel" });
    // The list stays mounted under the page, but nothing in it can be reached.
    const list = screen.getByRole("list", { name: "Contacts" });
    expect(list.closest("[inert]")).not.toBeNull();

    await userEvent
      .setup()
      .click(screen.getByRole("link", { name: "Back to contacts" }));
    await waitFor(() => expect(app.location()).toBe("/contacts?q=maya"));
  });

  it("keeps Tab inside the sheet, and Esc closes it wherever focus is", async () => {
    window.innerWidth = 1024;
    const app = renderApp("/contacts/c1");
    const user = userEvent.setup();
    const dialog = await screen.findByRole("dialog", {
      name: "Contact details",
    });
    await screen.findByRole("heading", { name: "Maya Patel" });

    for (let step = 0; step < 6; step += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await user.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    act(() => (document.activeElement as HTMLElement).blur());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(app.location()).toBe("/contacts"));
  });

  it("returns focus to the contact's name when it closes", async () => {
    renderApp("/contacts");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("link", { name: "Maya Patel" }));
    await screen.findByRole("heading", { name: "Maya Patel" });

    await user.click(screen.getByRole("link", { name: "Close contact" }));
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Maya Patel" })).toHaveFocus(),
    );
  });

  it("brings a phone back to the same scroll position and card", async () => {
    window.innerWidth = 375;
    const app = renderApp("/contacts?q=maya");
    const user = userEvent.setup();
    const card = await screen.findByRole("link", { name: /Maya Patel/ });
    const list = card.closest("ul")!;
    const scroller = list.closest(".overflow-auto")!;
    scroller.scrollTop = 400;

    await user.click(card);
    await screen.findByRole("heading", { name: "Maya Patel" });
    await user.click(screen.getByRole("link", { name: "Back to contacts" }));

    await waitFor(() => expect(app.location()).toBe("/contacts?q=maya"));
    expect(scroller.isConnected).toBe(true);
    expect(scroller.scrollTop).toBe(400);
    expect(
      within(list).getByRole("link", { name: /Maya Patel/ }),
    ).toHaveFocus();
  });
});

describe("activity (R14)", () => {
  it("wraps both sides of a long change on mobile", async () => {
    window.innerWidth = 360;
    const from = "a".repeat(60) + "@old.example";
    const to = "a".repeat(60) + "@new.example";
    const item = { ...edit, payload: { changes: { email: { from, to } } } };
    activityReturns({ "": { items: [item], nextCursor: null } });
    renderApp("/contacts/c1");
    for (const value of [from, to]) {
      const text = await screen.findByText(value);
      expect(text).toHaveClass("wrap-anywhere");
      expect(text).not.toHaveClass("truncate");
    }
  });

  it("starts activity while the contact is loading and uses the result once", async () => {
    let releaseDetails!: () => void;
    const pendingDetails = new Promise<void>((resolve) => {
      releaseDetails = resolve;
    });
    let detailsStarted = false;
    let activityRequests = 0;
    server.use(
      http.get(`${API}${ApiPath.contacts.detail(maya.id)}`, async () => {
        detailsStarted = true;
        await pendingDetails;
        return HttpResponse.json(maya);
      }),
      http.get(`${API}${ApiPath.contacts.activity(maya.id)}`, () => {
        activityRequests++;
        return HttpResponse.json({ items: [edit], nextCursor: null });
      }),
    );

    renderApp("/contacts/c1");
    try {
      await waitFor(() => {
        expect(detailsStarted).toBe(true);
        expect(activityRequests).toBe(1);
      });
      expect(screen.queryByText("Dana")).toBeNull();
    } finally {
      releaseDetails();
    }
    expect(await screen.findByText("Dana")).toBeInTheDocument();
    expect(activityRequests).toBe(1);
  });

  it("keeps the contact visible when only the activity request fails", async () => {
    server.use(
      http.get(`${API}${ApiPath.contacts.activity(maya.id)}`, () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 503 }),
      ),
    );
    renderApp("/contacts/c1");

    await screen.findByText("Couldn’t load activity.");
    const heading = screen.getByRole("heading", { name: "Maya Patel" });
    activityReturns({ "": { items: [edit], nextCursor: null } });
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Dana")).toBeVisible();
    expect(heading).toBeVisible();
  });

  it("retries the failed activity cursor and keeps earlier entries", async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get(API + ApiPath.contacts.activity(maya.id), ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        if (!cursor)
          return HttpResponse.json({ items: [edit], nextCursor: "older" });
        if (cursors.length === 2) return HttpResponse.error();
        return HttpResponse.json({ items: [tagAdded], nextCursor: null });
      }),
    );
    renderApp("/contacts/c1");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByText("Dana")).toBeVisible();
    await user.click(retry);
    expect(await screen.findByText("added a tag")).toBeVisible();
    expect(cursors).toEqual([null, "older", "older"]);
  });

  it("reads as the spec says: who, what, old → new, and the tag", async () => {
    renderApp("/contacts/c1");
    const activity = await screen.findByRole("region", {
      name: "Recent activity",
    });
    const items = await within(activity).findAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Dana updated 1 field");
    expect(items[0]).toHaveTextContent("maya@acme.io");
    expect(items[0]).toHaveTextContent("maya.patel@acme.io");
    expect(items[1]).toHaveTextContent("You added a tag");
    expect(items[1]).toHaveTextContent("VIP");
  });

  it("loads older entries with Show more", async () => {
    activityReturns({
      "": { items: [edit], nextCursor: "a2" },
      a2: { items: [tagAdded], nextCursor: null },
    });
    renderApp("/contacts/c1");
    const activity = await screen.findByRole("region", {
      name: "Recent activity",
    });
    await within(activity).findByText("Dana");

    await act(async () => {
      await userEvent
        .setup()
        .click(within(activity).getByRole("button", { name: "Show more" }));
    });
    expect(
      await within(activity).findByText("added a tag"),
    ).toBeInTheDocument();
    expect(
      within(activity).queryByRole("button", { name: "Show more" }),
    ).toBeNull();
  });

  it("says so when there is none yet", async () => {
    activityReturns({ "": { items: [], nextCursor: null } });
    renderApp("/contacts/c1");
    expect(
      await screen.findByText(
        "No activity yet. Edits and tag changes appear here.",
      ),
    ).toBeInTheDocument();
  });
});
