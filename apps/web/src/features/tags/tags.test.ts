import type { ContactListItem } from "@roster/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiPath } from "@/api/paths";
import { contact, page, tags } from "@/test/fixtures";
import { renderApp } from "@/test/renderApp";
import { API, server } from "@/test/server";

const vip = { id: "t4", name: "VIP" };
const lead = { id: "t2", name: "Lead" };
const maya = contact({
  id: "c1",
  firstName: "Maya",
  lastName: "Patel",
  tags: [vip],
});
const DETAIL = `${API}${ApiPath.contacts.list}/:id`;

let posted: unknown[] = [];
let deleted: string[] = [];
let activityCalls = 0;
let tagListCalls = 0;
/** What the server holds: every GET answers with this. */
let current: ContactListItem = maya;

beforeEach(() => {
  posted = [];
  deleted = [];
  activityCalls = 0;
  tagListCalls = 0;
  current = maya;
  sessionStorage.clear();
  window.innerWidth = 1440;
  server.use(
    http.get(`${API}${ApiPath.tags.list}`, () => {
      tagListCalls += 1;
      return HttpResponse.json(tags);
    }),
    http.get(`${API}${ApiPath.contacts.list}`, () =>
      HttpResponse.json(page([current])),
    ),
    http.get(`${DETAIL}/activity`, () => {
      activityCalls += 1;
      return HttpResponse.json({ items: [], nextCursor: null });
    }),
    http.get(DETAIL, () => HttpResponse.json(current)),
    http.post(`${DETAIL}/tags`, async ({ request }) => {
      const body = (await request.json()) as { tagId?: string; name?: string };
      posted.push(body);
      const tag = body.name ? { id: "t9", name: body.name } : lead;
      current = { ...current, tags: [...current.tags, tag] };
      return HttpResponse.json(current);
    }),
    http.delete(`${DETAIL}/tags/:tagId`, ({ params }) => {
      deleted.push(String(params["tagId"]));
      current = {
        ...current,
        tags: current.tags.filter((t) => t.id !== params["tagId"]),
      };
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

async function openMaya() {
  renderApp("/contacts/c1");
  const user = userEvent.setup();
  const panel = await screen.findByRole("region", { name: "Contact details" });
  await within(panel).findByText("VIP");
  return { user, panel };
}

describe("tags in the panel (R12)", () => {
  it("adds an existing tag at once, in the panel and the row", async () => {
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Add tag" }));

    const dialog = screen.getByRole("dialog", {
      name: "Add a tag to Maya Patel",
    });
    expect(within(dialog).getByLabelText("Find or create a tag")).toHaveFocus();
    // Maya has VIP already, so it isn't offered.
    expect(within(dialog).queryByRole("radio", { name: "VIP" })).toBeNull();
    const add = within(dialog).getByRole("button", { name: "Add tag" });
    expect(add).toBeDisabled();

    await user.click(within(dialog).getByRole("radio", { name: "Lead" }));
    await user.click(within(dialog).getByRole("button", { name: "Add Lead" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(posted).toEqual([{ tagId: "t2" }]);
    expect(within(panel).getByText("Lead")).toBeVisible();
    expect(screen.getByRole("row", { current: true })).toHaveTextContent(
      "Lead",
    );
    // The new activity entry is asked for.
    await waitFor(() => expect(activityCalls).toBe(2));
  });

  it("creates a tag from a new name, and refreshes the tag list", async () => {
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Add tag" }));
    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("Find or create a tag"),
      " Partner ",
    );

    await user.click(
      within(dialog).getByRole("radio", { name: "Create “Partner”" }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add Partner" }),
    );

    await waitFor(() => expect(posted).toEqual([{ name: "Partner" }]));
    expect(await within(panel).findByText("Partner")).toBeVisible();
    await waitFor(() => expect(tagListCalls).toBeGreaterThan(1));
  });

  it("offers no Create for a name that exists in another letter case", async () => {
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Add tag" }));
    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("Find or create a tag"),
      "lead",
    );
    expect(within(dialog).getByRole("radio", { name: "Lead" })).toBeVisible();
    expect(within(dialog).queryByRole("radio", { name: /Create/ })).toBeNull();
  });

  it("removes a tag at once, in the panel and the row", async () => {
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Remove VIP" }));

    await waitFor(() => expect(deleted).toEqual(["t4"]));
    expect(await within(panel).findByText("No tags yet.")).toBeVisible();
    expect(screen.getByRole("row", { current: true })).not.toHaveTextContent(
      "VIP",
    );
  });

  it("shows a failure, keeps the dialog for a retry, and the tags as they were", async () => {
    server.use(
      http.post(`${DETAIL}/tags`, () =>
        HttpResponse.json(
          { code: "INTERNAL", requestId: "r-7" },
          { status: 500 },
        ),
      ),
    );
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Add tag" }));
    await user.click(screen.getByRole("radio", { name: "Lead" }));
    await user.click(screen.getByRole("button", { name: "Add Lead" }));

    expect(
      await screen.findByText(
        "Couldn’t add tag. Something went wrong on our side. Request ID r-7.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Add Lead" })).toBeEnabled();
    await user.keyboard("{Escape}");
    expect(within(panel).queryByText("Lead")).toBeNull();
  });

  it("closes only the dialog on Esc, and returns focus to Add tag", async () => {
    const { user, panel } = await openMaya();
    const addButton = within(panel).getByRole("button", { name: "Add tag" });
    await user.click(addButton);
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("region", { name: "Contact details" }),
    ).toBeVisible();
    expect(addButton).toHaveFocus();
  });
});
