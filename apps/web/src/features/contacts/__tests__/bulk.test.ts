import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiPath } from "@/api/paths";
import { contact, page, tags } from "@/test/fixtures";
import { renderApp } from "@/test/renderApp";
import { API, server } from "@/test/server";

const vip = { id: "t4", name: "VIP" };
const ids = (n: number, from = 1) =>
  Array.from(
    { length: n },
    (_, i) => `00000000-0000-4000-8000-${String(from + i).padStart(12, "0")}`,
  );
const first = ids(3).map((id, i) =>
  contact({ id, firstName: ["Maya", "Dan", "Sofia"][i]!, lastName: "Test" }),
);
const second = ids(2, 4).map((id, i) =>
  contact({
    id,
    firstName: ["Liam", "Aisha"][i]!,
    lastName: "Test",
    tags: [vip],
  }),
);

let sent: { tagId?: string; name?: string; contactIds: string[] }[] = [];

function listHandler() {
  return http.get(`${API}${ApiPath.contacts.list}`, ({ request }) => {
    const cursor = new URL(request.url).searchParams.get("cursor");
    return HttpResponse.json(cursor ? page(second) : page(first, "page-2"));
  });
}

function bulkAnswers(...answers: Response[]) {
  server.use(
    http.post(`${API}${ApiPath.tags.bulkAssign}`, async ({ request }) => {
      sent.push((await request.json()) as (typeof sent)[number]);
      return (
        answers.shift() ??
        HttpResponse.json({ applied: 1, alreadyTagged: 1, notFound: 0 })
      );
    }),
  );
}

beforeEach(() => {
  sent = [];
  sessionStorage.clear();
  window.innerWidth = 1440;
  server.use(listHandler());
});

async function showList(path = "/contacts") {
  renderApp(path);
  const user = userEvent.setup();
  await screen.findByText("Maya Test");
  return user;
}

describe("bulk tagging (R13)", () => {
  it("replaces the toolbar, adds a tag with exact counts, then clears", async () => {
    bulkAnswers();
    const user = await showList();
    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    await user.click(screen.getByRole("checkbox", { name: "Select Dan Test" }));

    expect(screen.getByText("2 contacts selected")).toBeVisible();
    expect(screen.queryByLabelText("Search contacts")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Add tag" }));
    const dialog = screen.getByRole("dialog", {
      name: "Add a tag to 2 contacts",
    });
    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    expect(
      within(dialog).getByText("Contacts that already have VIP are skipped."),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Add VIP" }));

    expect(
      await screen.findByText("Added VIP to 1 contact. 1 already had it."),
    ).toBeVisible();
    expect(sent).toEqual([
      { tagId: "t4", contactIds: [first[0]!.id, first[1]!.id] },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText("Search contacts")).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    ).not.toBeChecked();
  });

  it("selects the page from the header, carries the ticks to the next page, and sends them all", async () => {
    bulkAnswers();
    const user = await showList();
    const header = screen.getByRole("checkbox", {
      name: "Select all on this page",
    });
    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    expect((header as HTMLInputElement).indeterminate).toBe(true);
    await user.click(header);
    expect(screen.getByText("3 contacts selected")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(
      await screen.findByRole("checkbox", { name: "Select Liam Test" }),
    );
    expect(screen.getByText("4 contacts selected")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Add tag" }));
    await user.click(screen.getByRole("radio", { name: "VIP" }));
    await user.click(screen.getByRole("button", { name: "Add VIP" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.contactIds).toEqual([...ids(3), second[0]!.id]);
  });

  it("clears the selection when the sort changes", async () => {
    const user = await showList();
    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Search contacts")).toBeVisible();

    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    expect(screen.getByText("1 contact selected")).toBeVisible();
    // A new sort is a new list: the old ticks don't apply.
    await user.click(screen.getByRole("button", { name: /^Name/ }));
    await waitFor(() =>
      expect(screen.queryByText("1 contact selected")).toBeNull(),
    );
    expect(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    ).not.toBeChecked();
  });

  it("keeps the selection after a failure, and Try again sends it again", async () => {
    bulkAnswers(HttpResponse.error() as unknown as Response);
    const user = await showList();
    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    await user.click(screen.getByRole("button", { name: "Add tag" }));
    await user.click(screen.getByRole("radio", { name: "VIP" }));
    await user.click(screen.getByRole("button", { name: "Add VIP" }));

    expect(
      await screen.findByText(
        /Couldn’t add tag\. Network error\. Retrying is safe/,
      ),
    ).toBeVisible();
    expect(screen.getByText("1 contact selected")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Added VIP to 1 contact. 1 already had it.");
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });

  it("on a phone, Select shows checkboxes and the bulk buttons sit above the pager", async () => {
    window.innerWidth = 360;
    bulkAnswers();
    const user = await showList();
    expect(screen.queryByRole("checkbox")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Select" }));
    await user.click(
      screen.getByRole("checkbox", { name: "Select Sofia Test" }),
    );
    expect(screen.getByText("1 selected")).toBeVisible();
    // The pager stays, so the selection can grow across pages (R13).
    expect(screen.getByRole("navigation", { name: "Pages" })).toBeVisible();
    // The search stays on phones (Figma M6).
    expect(screen.getByLabelText("Search contacts")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Add tag" }));
    expect(
      screen.getByRole("dialog", { name: "Add a tag to 1 contact" }),
    ).toBeVisible();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Remove tag" }));
    expect(
      screen.getByRole("dialog", { name: "Remove a tag from 1 contact" }),
    ).toBeVisible();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Pages" })).toBeVisible();
  });

  it("can't tick old rows while a new sort loads", async () => {
    let answer: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const user = await showList();
    server.use(
      http.get(`${API}${ApiPath.contacts.list}`, async () => {
        await gate;
        return HttpResponse.json(page([...first].reverse()));
      }),
    );
    await user.click(screen.getByRole("button", { name: /^Name/ }));

    // The old rows stay, dimmed, but their boxes are off until the new rows come.
    expect(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: "Select all on this page" }),
    ).toBeDisabled();
    answer();
    await waitFor(() =>
      expect(
        screen.getByRole("checkbox", { name: "Select Maya Test" }),
      ).toBeEnabled(),
    );
  });

  it("never brings old ticks back after the list changes and changes back", async () => {
    const user = await showList();
    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    await user.click(screen.getByRole("button", { name: /^Name/ }));
    await waitFor(() =>
      expect(screen.queryByText("1 contact selected")).toBeNull(),
    );
    await user.click(screen.getByRole("button", { name: /^Created/ }));
    await screen.findByRole("checkbox", { name: "Select Maya Test" });
    expect(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    ).not.toBeChecked();
    expect(screen.queryByText(/selected/)).toBeNull();
  });

  it("Try again sends to the contacts first chosen, and keeps later ticks", async () => {
    bulkAnswers(HttpResponse.error() as unknown as Response);
    const user = await showList();
    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    await user.click(screen.getByRole("button", { name: "Add tag" }));
    await user.click(screen.getByRole("radio", { name: "VIP" }));
    await user.click(screen.getByRole("button", { name: "Add VIP" }));
    await screen.findByRole("button", { name: "Try again" });

    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    await user.click(screen.getByRole("checkbox", { name: "Select Dan Test" }));
    await user.click(screen.getByRole("button", { name: "Try again" }));

    await screen.findByText("Added VIP to 1 contact. 1 already had it.");
    expect(sent[1]?.contactIds).toEqual([first[0]!.id]);
    expect(
      screen.getByRole("checkbox", { name: "Select Dan Test" }),
    ).toBeChecked();
    expect(screen.getByText("1 contact selected")).toBeVisible();
  });
});

describe("bulk tag removal", () => {
  let removals: { tagId: string; contactIds: string[] }[] = [];

  /** Each call takes the next answer; once they run out, a success. */
  function removeAnswers(...answers: (() => Response | Promise<Response>)[]) {
    removals = [];
    server.use(
      http.post(`${API}${ApiPath.tags.bulkRemove}`, async ({ request }) => {
        removals.push((await request.json()) as (typeof removals)[number]);
        const answer = answers.shift();
        if (answer) return answer();
        return HttpResponse.json({ removed: 1, notTagged: 1, notFound: 0 });
      }),
    );
  }

  const serverError = () =>
    HttpResponse.json({ code: "INTERNAL", requestId: "r-7" }, { status: 500 });

  /** Ticks Maya and Dan, then opens the dialog. */
  async function openRemove(path?: string) {
    const user = await showList(path);
    const select = screen.queryByRole("button", { name: "Select" });
    if (select) await user.click(select); // phones only
    await user.click(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    );
    await user.click(screen.getByRole("checkbox", { name: "Select Dan Test" }));
    await user.click(screen.getByRole("button", { name: "Remove tag" }));
    const dialog = screen.getByRole("dialog", {
      name: "Remove a tag from 2 contacts",
    });
    await within(dialog).findByRole("radio", { name: "VIP" });
    return { user, dialog };
  }

  it("removes a tag with exact counts, then clears the selection", async () => {
    removeAnswers();
    const { user, dialog } = await openRemove();
    expect(within(dialog).getByLabelText("Find a tag")).toHaveFocus();
    expect(
      within(dialog).getByText("Choose an existing tag to remove."),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: "Remove tag" }),
    ).toBeDisabled();

    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    expect(
      within(dialog).getByText("Only selected contacts with VIP will change."),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Remove VIP" }),
    );

    expect(await screen.findByText("Removed VIP from 1 contact")).toBeVisible();
    expect(
      screen.getByText("1 selected contact didn’t have VIP."),
    ).toBeVisible();
    expect(removals).toEqual([
      { tagId: "t4", contactIds: [first[0]!.id, first[1]!.id] },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText("Search contacts")).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Select Maya Test" }),
    ).not.toBeChecked();
  });

  it("offers only tags in use, and never Create", async () => {
    server.use(
      http.get(`${API}${ApiPath.tags.list}`, () =>
        HttpResponse.json(
          tags.map((tag) => ({ ...tag, unused: tag.name === "Lead" })),
        ),
      ),
    );
    const { user, dialog } = await openRemove();
    expect(within(dialog).queryByRole("radio", { name: "Lead" })).toBeNull();

    await user.type(within(dialog).getByLabelText("Find a tag"), "Partner");
    expect(within(dialog).getByText("No tags match.")).toBeVisible();
    expect(within(dialog).queryByRole("radio")).toBeNull();
  });

  it("keeps the dialog and the selection after a failure, and Try again sends it again", async () => {
    removeAnswers(serverError);
    const { user, dialog } = await openRemove();
    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Remove VIP" }),
    );

    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Couldn’t remove VIP. Try again.");
    expect(alert).toHaveTextContent(
      "Your selection is still in place. Request ID r-7.",
    );
    expect(screen.getByText("2 contacts selected")).toBeInTheDocument();
    const retry = within(dialog).getByRole("button", { name: "Try again" });
    // The button was off while it sent, so the keyboard needs its place back.
    expect(retry).toHaveFocus();

    // The failure was about VIP, so another tag starts clean.
    await user.click(within(dialog).getByRole("radio", { name: "Lead" }));
    expect(within(dialog).queryByRole("alert")).toBeNull();
    expect(
      within(dialog).getByRole("button", { name: "Remove Lead" }),
    ).toBeEnabled();

    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Removed VIP from 1 contact")).toBeVisible();
    expect(removals).toHaveLength(2);
    expect(removals[1]).toEqual(removals[0]);
  });

  it("says so in a toast when the dialog was closed before it failed", async () => {
    let answer: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    removeAnswers(async () => {
      await gate;
      return serverError();
    });
    const { user, dialog } = await openRemove();
    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Remove VIP" }),
    );
    expect(
      within(dialog).getByRole("button", { name: "Removing…" }),
    ).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    answer();

    expect(
      await screen.findByText(
        "Your selection is still in place. Request ID r-7.",
      ),
    ).toBeVisible();
    expect(screen.getByText("Couldn’t remove VIP. Try again.")).toBeVisible();
    expect(screen.getByText("2 contacts selected")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Removed VIP from 1 contact")).toBeVisible();
    expect(removals[1]).toEqual(removals[0]);
  });

  it("removes only from the button: Enter in the search or on a tag does nothing", async () => {
    removeAnswers();
    const { user, dialog } = await openRemove();
    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    await user.keyboard("{Enter}");
    await user.type(within(dialog).getByLabelText("Find a tag"), "vi{Enter}");
    expect(
      within(dialog).getByRole("button", { name: "Remove VIP" }),
    ).toBeEnabled();
    expect(removals).toHaveLength(0);

    within(dialog).getByRole("button", { name: "Remove VIP" }).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Removed VIP from 1 contact")).toBeVisible();
    expect(removals).toHaveLength(1);
  });

  // The API removed the tag, but its answer never arrived. The refreshed tag
  // list then has VIP on no contact, and the filtered list is empty.
  it.each([
    ["a desktop", 1440],
    ["a phone", 360],
  ])(
    "on %s, keeps an unconfirmed removal on offer when the refresh takes its tag away",
    async (_, width) => {
      window.innerWidth = width;
      let tagged = true;
      removeAnswers(() => {
        tagged = false;
        return HttpResponse.error();
      });
      server.use(
        http.get(`${API}${ApiPath.contacts.list}`, () =>
          HttpResponse.json(page(tagged ? first : [])),
        ),
        http.get(`${API}${ApiPath.tags.list}`, () =>
          HttpResponse.json(
            tags.map((tag) => ({
              ...tag,
              unused: tag.name === "VIP" && !tagged,
            })),
          ),
        ),
      );
      const { user, dialog } = await openRemove("/contacts?tag=VIP");
      await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
      await user.click(
        within(dialog).getByRole("button", { name: "Remove VIP" }),
      );

      // Both refresh by themselves, behind and inside the dialog.
      await waitFor(() => expect(screen.queryByText("Maya Test")).toBeNull());
      await waitFor(() =>
        expect(within(dialog).queryByRole("radio", { name: "VIP" })).toBeNull(),
      );
      const alert = within(dialog).getByRole("alert");
      expect(alert).toBeVisible();
      expect(alert).toHaveTextContent("Couldn’t confirm VIP was removed.");
      expect(alert).toHaveTextContent(
        "Trying again removes VIP from any of these contacts that have it now",
      );

      // Searching for another tag doesn't lose it either.
      await user.type(within(dialog).getByLabelText("Find a tag"), "lead");
      await user.click(
        within(dialog).getByRole("button", { name: "Try again" }),
      );
      expect(
        await screen.findByText("Removed VIP from 1 contact"),
      ).toBeVisible();
      expect(removals).toHaveLength(2);
      expect(removals[1]).toEqual(removals[0]);
    },
  );

  it("says in the toast that a closed removal is unconfirmed, and refreshes the list", async () => {
    let answer: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    removeAnswers(async () => {
      await gate;
      return HttpResponse.error();
    });
    const { user, dialog } = await openRemove();
    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Remove VIP" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    server.use(
      http.get(`${API}${ApiPath.contacts.list}`, () =>
        HttpResponse.json(page(second)),
      ),
    );
    answer();

    expect(
      await screen.findByText("Couldn’t confirm VIP was removed."),
    ).toBeVisible();
    expect(screen.queryByText(/Retrying is safe/)).toBeNull();
    expect(await screen.findByText("Liam Test")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Removed VIP from 1 contact")).toBeVisible();
    expect(removals[1]).toEqual(removals[0]);
  });

  it("empties a list filtered by the removed tag, and keeps the filter", async () => {
    let tagged = true;
    removeAnswers(() => {
      tagged = false;
      return HttpResponse.json({ removed: 2, notTagged: 0, notFound: 0 });
    });
    server.use(
      http.get(`${API}${ApiPath.contacts.list}`, () =>
        HttpResponse.json(page(tagged ? first : [])),
      ),
      http.get(`${API}${ApiPath.tags.list}`, () =>
        HttpResponse.json(
          tags.map((tag) => ({
            ...tag,
            unused: tag.name === "VIP" && !tagged,
          })),
        ),
      ),
    );
    const { user, dialog } = await openRemove("/contacts?tag=VIP");
    await user.click(within(dialog).getByRole("radio", { name: "VIP" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Remove VIP" }),
    );

    expect(
      await screen.findByText("Removed VIP from 2 contacts"),
    ).toBeVisible();
    await waitFor(() => expect(screen.queryByText("Maya Test")).toBeNull());
    expect(
      screen.getByRole("button", { name: /Remove .*VIP/ }),
    ).toBeVisible();
    const nav = screen.getByRole("navigation", { name: "Quick views" });
    await waitFor(() =>
      expect(within(nav).queryByRole("link", { name: "VIP" })).toBeNull(),
    );
  });
});
