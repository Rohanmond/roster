import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiPath } from "@/api/paths";
import { contact, page } from "@/test/fixtures";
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

  it("on a phone, Select shows checkboxes and the bulk button sits above the pager", async () => {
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

    await user.click(
      screen.getByRole("button", { name: "Add tag to 1 contact" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Add a tag to 1 contact" }),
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
