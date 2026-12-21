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

  it("drops an unused tag from the sidebar and the filter, but still offers it in the picker", async () => {
    // As the API does: every tag, marked unused when no contact has it. Maya
    // is the only contact.
    server.use(
      http.get(`${API}${ApiPath.tags.list}`, () =>
        HttpResponse.json(
          tags.map((tag) => ({
            ...tag,
            unused: !current.tags.some((own) => own.id === tag.id),
          })),
        ),
      ),
      // The Filter menu asks for these; the contact route above would answer.
      http.get(`${API}${ApiPath.contacts.companies}`, () =>
        HttpResponse.json([]),
      ),
    );
    const { user, panel } = await openMaya();
    const nav = screen.getByRole("navigation", { name: "Quick views" });
    expect(await within(nav).findByRole("link", { name: "VIP" })).toBeVisible();
    // Unused built-in views are hidden too.
    await waitFor(() =>
      expect(within(nav).queryByRole("link", { name: "Lead" })).toBeNull(),
    );

    await user.click(screen.getByRole("button", { name: "Filter" }));
    const menu = screen.getByRole("group", { name: "Filters" });
    expect(within(menu).getByRole("checkbox", { name: "VIP" })).toBeVisible();
    expect(within(menu).queryByRole("checkbox", { name: "Lead" })).toBeNull();
    await user.keyboard("{Escape}");

    await user.click(within(panel).getByRole("button", { name: "Remove VIP" }));
    await waitFor(() =>
      expect(within(nav).queryByRole("link", { name: "VIP" })).toBeNull(),
    );
    expect(within(nav).queryByText("Quick views")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Filter" }));
    const emptied = screen.getByRole("group", { name: "Filters" });
    expect(within(emptied).getByLabelText("Company")).toBeVisible();
    expect(within(emptied).queryByRole("group", { name: "Tag" })).toBeNull();

    await user.click(within(panel).getByRole("button", { name: "Add tag" }));
    const dialog = screen.getByRole("dialog");
    for (const { name } of tags) {
      expect(within(dialog).getByRole("radio", { name })).toBeVisible();
    }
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

  it("holds every tag control while a change is on its way", async () => {
    let answer: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post(`${DETAIL}/tags`, async () => {
        await gate;
        current = { ...current, tags: [...current.tags, lead] };
        return HttpResponse.json(current);
      }),
    );
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Add tag" }));
    await user.click(screen.getByRole("radio", { name: "Lead" }));
    await user.click(screen.getByRole("button", { name: "Add Lead" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    // A remove now could be answered before the add, and the add's answer
    // would bring VIP back. The controls wait instead.
    expect(
      within(panel).getByRole("button", { name: "Remove VIP" }),
    ).toBeDisabled();
    expect(
      within(panel).getByRole("button", { name: "Add tag" }),
    ).toBeDisabled();
    answer();
    await waitFor(() =>
      expect(
        within(panel).getByRole("button", { name: "Remove VIP" }),
      ).toBeEnabled(),
    );
    expect(within(panel).getByText("Lead")).toBeVisible();
  });

  it("says when the tags can't load, and tries again", async () => {
    let fail = true;
    server.use(
      http.get(`${API}${ApiPath.tags.list}`, () =>
        fail
          ? HttpResponse.json({ code: "INTERNAL" }, { status: 500 })
          : HttpResponse.json(tags),
      ),
    );
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Add tag" }));
    const dialog = screen.getByRole("dialog");
    expect(
      await within(dialog).findByText("Couldn’t load tags."),
    ).toBeVisible();
    expect(within(dialog).queryByText("No tags match.")).toBeNull();

    fail = false;
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));
    expect(
      await within(dialog).findByRole("radio", { name: "Lead" }),
    ).toBeVisible();
  });

  it("explains the 25-character limit instead of offering Create", async () => {
    const { user, panel } = await openMaya();
    await user.click(within(panel).getByRole("button", { name: "Add tag" }));
    const box = screen.getByLabelText("Find or create a tag");
    await user.type(box, "x".repeat(26));
    expect(
      screen.getByText("Tag names can be up to 25 characters."),
    ).toBeVisible();
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("radio", { name: /Create/ })).toBeNull();
  });
});
