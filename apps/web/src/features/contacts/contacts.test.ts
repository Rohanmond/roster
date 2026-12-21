import type { ContactListPage } from "@roster/shared";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiPath } from "@/api/paths";
import { contact, page, tags } from "@/test/fixtures";
import { renderApp } from "@/test/renderApp";
import { API, server } from "@/test/server";

const LIST = `${API}${ApiPath.contacts.list}`;

/** Every list request the app made, as URLSearchParams, in order. */
let requests: URLSearchParams[] = [];

/** Answers the list with `respond`, and records what was asked. */
function listReturns(
  respond: (
    params: URLSearchParams,
  ) => ContactListPage | Promise<ContactListPage>,
) {
  server.use(
    http.get(LIST, async ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      return HttpResponse.json(await respond(params));
    }),
  );
}

beforeEach(() => {
  requests = [];
  sessionStorage.clear();
});

const rows = () => screen.getAllByRole("row").slice(1); // minus the header row

describe("compact contact tags", () => {
  it("keeps one pill in a row and describes the remaining tags on hover or focus", async () => {
    window.innerWidth = 1440;
    listReturns(() => page([contact({ tags })]));
    renderApp("/contacts");
    const user = userEvent.setup();
    const row = within(await screen.findByRole("row", { name: /Maya Patel/ }));
    expect(row.getByText("Customer")).toBeVisible();
    expect(row.queryByText("Lead")).toBeNull();
    const more = row.getByRole("button", {
      name: "3 more tags for Maya Patel",
    });
    expect(more).toHaveTextContent("+3");
    await user.hover(more);
    const tooltip = screen.getByRole("tooltip");
    expect(more).toHaveAttribute("aria-describedby", tooltip.id);
    for (const tag of tags.slice(1))
      expect(within(tooltip).getByText(tag.name)).toBeVisible();
    await user.unhover(more);
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => more.focus());
    expect(screen.getByRole("tooltip")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(more).toHaveFocus();
  });

  it("shows two pills on mobile and opens the remaining tags without following the card link", async () => {
    window.innerWidth = 360;
    listReturns(() => page([contact({ tags })]));
    const app = renderApp("/contacts");
    const user = userEvent.setup();
    const more = await screen.findByRole("button", {
      name: "2 more tags for Maya Patel",
    });
    expect(more.closest("a")).toBeNull();
    const card = within(more.closest("li")!);
    expect(card.getByText("Customer")).toBeVisible();
    expect(card.getByText("Lead")).toBeVisible();
    await user.click(more);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Prospect");
    expect(app.location()).toBe("/contacts");
    await user.click(document.body);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("omits the counter for empty and single-tag rows", async () => {
    listReturns(() => page([contact(), contact({ tags: tags.slice(0, 1) })]));
    renderApp("/contacts");
    await screen.findByText("Customer", { selector: "td span" });
    expect(screen.queryByRole("button", { name: /more tags for/ })).toBeNull();
  });
});

describe("the list (R1)", () => {
  it.each([360, 1440])(
    "keeps a way back on an empty cursor page at %i px",
    async (width) => {
      window.innerWidth = width;
      listReturns((params) =>
        params.has("cursor") ? page([]) : page([contact()]),
      );
      const app = renderApp("/contacts?tag=VIP&cursor=c2");
      const first = await screen.findByRole("button", { name: "First page" });
      expect(screen.getByText("No contacts on this page")).toBeVisible();
      await userEvent.setup().click(first);
      await waitFor(() => expect(app.location()).toBe("/contacts?tag=VIP"));
    },
  );

  it("keeps Previous when the last row leaves a later page", async () => {
    window.innerWidth = 1440;
    listReturns((params) =>
      params.has("cursor") ? page([]) : page([contact()], "c2"),
    );
    const app = renderApp("/contacts?company=Acme");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Next" }));
    await screen.findByText("No contacts on this page");
    await user.click(screen.getByRole("button", { name: "Previous" }));
    await waitFor(() => expect(app.location()).toBe("/contacts?company=Acme"));
  });

  it("shows name, email, phone, company, tags and created date", async () => {
    listReturns(() =>
      page([
        contact({
          firstName: "Maya",
          lastName: "Patel",
          email: "maya@acme.com",
          phone: "+1 415 555 0100",
          company: "Acme Corp",
          tags: [{ id: "t4", name: "VIP" }],
          createdAt: "2026-12-18T10:00:00.000Z",
        }),
      ]),
    );
    renderApp("/contacts");

    const row = await screen.findByRole("row", { name: /Maya Patel/ });
    for (const text of [
      "maya@acme.com",
      "+1 415 555 0100",
      "Acme Corp",
      "VIP",
      "Dec 18, 2026",
    ]) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByText("50 per page · 1 contact")).toBeInTheDocument();
  });

  it("says so when the database is empty", async () => {
    renderApp("/contacts");
    const status = await screen.findByRole("status");
    expect(within(status).getByText("No contacts yet")).toBeInTheDocument();
    expect(
      within(status).getByText("Run the seed script to load sample contacts."),
    ).toBeInTheDocument();
  });

  it("says so above the last loaded rows when the browser goes offline (S8)", async () => {
    listReturns(() => page([contact()]));
    renderApp("/contacts");
    await screen.findByRole("row", { name: /Maya/ });

    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    act(() => window.dispatchEvent(new Event("offline")));
    expect(
      screen.getByText(
        "You’re offline. Showing the last loaded contacts; saving is paused.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Maya/ })).toBeInTheDocument();

    onLine.mockRestore();
    act(() => window.dispatchEvent(new Event("online")));
    expect(screen.queryByText(/You’re offline/)).not.toBeInTheDocument();
  });
});

describe("copy link (R6)", () => {
  it("copies the address and reads “Link copied” for a moment", async () => {
    listReturns(() => page([contact()]));
    renderApp("/contacts");
    await screen.findByRole("row", { name: /Maya/ });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await navigator.clipboard.readText()).toBe(window.location.href);
    expect(
      screen.getByRole("button", { name: "Link copied" }),
    ).toBeInTheDocument();
  });
});

describe("search (R2)", () => {
  it("shows a hint under 2 characters and sends nothing", async () => {
    listReturns(() => page([contact()]));
    renderApp("/contacts");
    await screen.findByRole("row", { name: /Maya/ });
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Search contacts"), "j");
    expect(
      screen.getByText(
        "Type at least 2 characters to search name, email or phone.",
      ),
    ).toBeInTheDocument();
    await delay(400); // longer than the 250 ms wait
    expect(requests.some((params) => params.has("q"))).toBe(false);
  });

  it("says which search the results still belong to when the box drops under 2 characters", async () => {
    listReturns(() => page([contact()]));
    const app = renderApp("/contacts?q=maya");
    await screen.findByRole("row", { name: /Maya/ });
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText("Search contacts"));
    await user.type(screen.getByLabelText("Search contacts"), "m");

    expect(
      screen.getByText(/Still showing results for “maya”/),
    ).toBeInTheDocument();
    expect(app.query().get("q")).toBe("maya");
  });

  it("empties the box and the URL from the × button", async () => {
    listReturns(() => page([contact()]));
    const app = renderApp("/contacts?q=maya");
    await screen.findByRole("row", { name: /Maya/ });

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Clear search" }));
    await waitFor(() => expect(app.location()).toBe("/contacts"));
    expect(screen.getByLabelText("Search contacts")).toHaveValue("");
    expect(screen.getByLabelText("Search contacts")).toHaveFocus();
  });

  it("never lets a slow “jo” answer replace “john” (test 9)", async () => {
    listReturns(async (params) => {
      const q = params.get("q");
      if (q === "jo") {
        await delay(600); // the slow one
        return page([contact({ firstName: "Joanna", lastName: "Slow" })]);
      }
      if (q === "john")
        return page([contact({ firstName: "John", lastName: "Fast" })]);
      return page([contact()]);
    });
    const app = renderApp("/contacts");
    await screen.findByRole("row", { name: /Maya/ });
    const user = userEvent.setup();
    const box = screen.getByLabelText("Search contacts");

    await user.type(box, "jo");
    await waitFor(() => expect(app.query().get("q")).toBe("jo"));
    await user.type(box, "hn");

    expect(
      await screen.findByRole("row", { name: /John Fast/ }),
    ).toBeInTheDocument();
    await delay(700); // the "jo" answer has arrived by now
    expect(
      screen.queryByRole("row", { name: /Joanna Slow/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /John Fast/ })).toBeInTheDocument();
  });

  it("writes typing to the URL without adding history entries", async () => {
    const app = renderApp("/contacts");
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Search contacts"), "maya");
    await waitFor(() => expect(app.query().get("q")).toBe("maya"));
    // `replace`, not `push`: Back should leave the search, not undo one letter.
    expect(app.navigationType()).toBe("REPLACE");
  });
});

describe("filters (R3)", () => {
  it("highlights a quick view only when the tag filter is exactly its tag", async () => {
    renderApp("/contacts?tag=VIP");
    const nav = await screen.findByRole("navigation", { name: "Quick views" });
    expect(within(nav).getByRole("link", { name: "VIP" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("heading", { name: "VIP" })).toBeInTheDocument();
  });

  it("shows VIP for ?tag=vip in the chip, quick view and filter menu", async () => {
    const app = renderApp("/contacts?tag=vip");
    const nav = await screen.findByRole("navigation", { name: "Quick views" });
    expect(within(nav).getByRole("link", { name: "VIP" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: /^Filter/ }));
    expect(await screen.findByRole("checkbox", { name: "VIP" })).toBeChecked();
    const chips = screen.getByRole("list", { name: "Active filters" });
    expect(within(chips).getByText("VIP")).toBeVisible();
    expect(within(chips).getByText("Tag is VIP")).toBeInTheDocument();
    expect(app.location()).toBe("/contacts?tag=vip");
  });

  it("uses saved tag names in URL order and keeps unknown names removable", async () => {
    let tagRequests = 0;
    server.use(
      http.get(`${API}${ApiPath.tags.list}`, () => {
        tagRequests++;
        return HttpResponse.json([
          { id: "t1", name: "iOS Partner" },
          { id: "t2", name: "Lead" },
        ]);
      }),
    );
    const url = "/contacts?tag=LEAD&tag=ios+partner&tag=OldTag&company=Acme";
    const app = renderApp(url);
    const chips = await screen.findByRole("list", { name: "Active filters" });
    const label = "Lead or iOS Partner or OldTag";
    expect(await within(chips).findByText(label)).toBeVisible();
    expect(tagRequests).toBe(1);
    expect(app.location()).toBe(url);

    const remove = within(chips).getByRole("button", {
      name: `Remove filter: Tag is ${label}`,
    });
    await userEvent.setup().click(remove);
    await waitFor(() => expect(app.location()).toBe("/contacts?company=Acme"));
  });

  it("highlights none with two tags, and the chip names both", async () => {
    renderApp("/contacts?tag=VIP&tag=Lead");
    const nav = await screen.findByRole("navigation", { name: "Quick views" });
    expect(
      within(nav).queryByRole("link", { current: "page" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Tag is VIP or Lead")).toBeInTheDocument();
  });

  it("sends several tags as repeated params, the form the API reads", async () => {
    listReturns(() => page([]));
    renderApp("/contacts?tag=VIP&tag=Lead");
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));
    expect(requests.at(-1)!.getAll("tag")).toEqual(["VIP", "Lead"]);
  });

  it("sets tags and company from the Filter menu, and counts them on the button", async () => {
    const app = renderApp("/contacts");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Filter" }));
    await user.click(await screen.findByRole("checkbox", { name: "VIP" }));
    await waitFor(() => expect(app.query().getAll("tag")).toEqual(["VIP"]));

    await user.type(screen.getByLabelText("Company"), "Acme Corp{Enter}");
    await waitFor(() => expect(app.query().get("company")).toBe("Acme Corp"));
    expect(
      screen.getByRole("button", { name: "Filter · 2" }),
    ).toBeInTheDocument();
  });

  it("loads initial companies immediately and waits 250 ms after the last change", async () => {
    const prefixes: string[] = [];
    server.use(
      http.get(`${API}${ApiPath.contacts.companies}`, ({ request }) => {
        const prefix = new URL(request.url).searchParams.get("prefix") ?? "";
        prefixes.push(prefix);
        return HttpResponse.json([prefix ? "Northwind" : "Acme"]);
      }),
    );
    renderApp("/contacts");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Filter" }));
    await screen.findByRole("button", { name: "Acme" });
    const input = screen.getByLabelText("Company");

    vi.useFakeTimers();
    try {
      fireEvent.change(input, { target: { value: "no" } });
      await act(() => vi.advanceTimersByTimeAsync(150));
      fireEvent.change(input, { target: { value: "north" } });
      expect(input).toHaveValue("north");
      await act(() => vi.advanceTimersByTimeAsync(249));
      expect(prefixes).toEqual([""]);
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(prefixes).toEqual(["", "north"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("suggests company names as you type, and picking one filters by it", async () => {
    listReturns(() => page([contact()]));
    const app = renderApp("/contacts");
    await screen.findByRole("row", { name: /Maya/ });
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.type(screen.getByLabelText("Company"), "ap");
    const suggestions = screen.getByRole("list", {
      name: "Company suggestions",
    });
    await user.click(
      await within(suggestions).findByRole("button", { name: "Aperture" }),
    );

    await waitFor(() =>
      expect(app.location()).toBe("/contacts?company=Aperture"),
    );
  });

  it("clears the company when its suggestion is chosen again", async () => {
    listReturns(() => page([contact()]));
    const app = renderApp("/contacts?company=Aperture");
    await screen.findByRole("row", { name: /Maya/ });
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Filter · 1" }));
    await user.click(
      await screen.findByRole("button", { name: "Aperture", pressed: true }),
    );
    await waitFor(() => expect(app.location()).toBe("/contacts"));
  });

  it("always shows Clear filters in the menu, disabled until a filter is set", async () => {
    listReturns(() => page([contact()]));
    renderApp("/contacts");
    await screen.findByRole("row", { name: /Maya/ });
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Filter" }));
    const panel = screen.getByRole("group", { name: "Filters" });
    const clear = within(panel).getByRole("button", { name: "Clear filters" });
    expect(clear).toBeDisabled();

    await user.click(within(panel).getByRole("checkbox", { name: "VIP" }));
    await waitFor(() => expect(clear).toBeEnabled());
  });

  it("shows the no-results message, and Clear filters removes them", async () => {
    listReturns((params) => (params.has("tag") ? page([]) : page([contact()])));
    const app = renderApp("/contacts?q=acme&tag=VIP&company=Acme");

    expect(
      await screen.findByText("No contacts match “acme” with 2 filters."),
    ).toBeInTheDocument();
    const status = screen.getByRole("status");
    expect(
      within(status).getByText("Try a different spelling, or clear filters."),
    ).toBeInTheDocument();
    // The column headers stay above the message on desktop.
    expect(
      screen.getByRole("columnheader", { name: /Company/ }),
    ).toBeInTheDocument();
    await userEvent
      .setup()
      .click(within(status).getByRole("button", { name: "Clear filters" }));

    await waitFor(() => expect(app.location()).toBe("/contacts?q=acme"));
  });
});

describe("sort (R4)", () => {
  it("sorts by name from the column header, then flips the direction", async () => {
    listReturns(() => page([contact()]));
    const app = renderApp("/contacts");
    const user = userEvent.setup();
    // Wait for the rows: the loading skeleton has its own header row.
    await screen.findByText("Maya Patel");
    const created = screen.getByRole("columnheader", { name: /Created/ });
    expect(created).toHaveAttribute("aria-sort", "descending");

    await user.click(screen.getByRole("button", { name: /Name/ }));
    await waitFor(() => expect(app.query().get("sort")).toBe("name"));
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );

    await user.click(screen.getByRole("button", { name: /Name/ }));
    await waitFor(() => expect(app.query().get("dir")).toBe("desc"));
  });
});

describe("paging and URL state (R5, R6)", () => {
  /**
   * Page 1 holds Maya and points to "c2"; page 2 holds Theo. Each contact is
   * made once, so a refetch returns the same id, as the real API would.
   */
  beforeEach(() => {
    const maya = contact({ firstName: "Maya", lastName: "Page-one" });
    const theo = contact({ firstName: "Theo", lastName: "Page-two" });
    listReturns((params) =>
      params.get("cursor") === "c2" ? page([theo]) : page([maya], "c2"),
    );
  });

  it("loads the next page while the pointer is on Next", async () => {
    listReturns((params) =>
      params.get("cursor") === "c2"
        ? page([contact({ firstName: "Theo" })])
        : { ...page([contact()]), nextCursor: "c2" },
    );
    renderApp("/contacts");
    await screen.findByRole("row", { name: /Maya/ });

    await userEvent.setup().hover(screen.getByRole("button", { name: /Next/ }));
    await waitFor(() =>
      expect(requests.some((params) => params.get("cursor") === "c2")).toBe(
        true,
      ),
    );
  });

  it("goes to the next page and back with Previous", async () => {
    const app = renderApp("/contacts");
    const user = userEvent.setup();
    expect(
      await screen.findByRole("button", { name: "Previous" }),
    ).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      await screen.findByRole("row", { name: /Theo/ }),
    ).toBeInTheDocument();
    expect(app.query().get("cursor")).toBe("c2");

    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(
      await screen.findByRole("row", { name: /Maya/ }),
    ).toBeInTheDocument();
    expect(app.query().has("cursor")).toBe(false);
  });

  it("still goes to the next page when session storage is blocked", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const app = renderApp("/contacts");
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Next" }));
    expect(
      await screen.findByRole("row", { name: /Theo/ }),
    ).toBeInTheDocument();
    expect(app.query().get("cursor")).toBe("c2");
    vi.restoreAllMocks();
  });

  it("offers “First page” on a shared link to a later page", async () => {
    renderApp("/contacts?cursor=c2");
    expect(
      await screen.findByRole("button", { name: "First page" }),
    ).toBeEnabled();
  });

  it("clears the cursor when a filter changes, and Back restores the page (test 10)", async () => {
    const app = renderApp("/contacts");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Next" }));
    await screen.findByRole("row", { name: /Theo/ });

    const nav = screen.getByRole("navigation", { name: "Quick views" });
    await user.click(within(nav).getByRole("link", { name: "VIP" }));
    await waitFor(() => expect(app.location()).toBe("/contacts?tag=VIP"));

    await act(() => app.back());
    await waitFor(() => expect(app.query().get("cursor")).toBe("c2"));
    expect(
      await screen.findByRole("row", { name: /Theo/ }),
    ).toBeInTheDocument();
  });

  it("turns Previous, Next and the prefetch off while a new filter loads", async () => {
    let release: () => void = () => {};
    const vipLoaded = new Promise<void>((resolve) => (release = resolve));
    listReturns(async (params) => {
      if (params.get("tag") !== "VIP") return page([contact()], "c2");
      await vipLoaded;
      return page([contact({ firstName: "Vera" })], "v2");
    });
    renderApp("/contacts");
    const user = userEvent.setup();
    await screen.findByRole("row", { name: /Maya/ });

    const nav = screen.getByRole("navigation", { name: "Quick views" });
    await user.click(within(nav).getByRole("link", { name: "VIP" }));
    const next = screen.getByRole("button", { name: "Next" });
    await waitFor(() => expect(next).toBeDisabled());
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    await user.hover(next);

    release();
    await screen.findByRole("row", { name: /Vera/ });
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(requests.at(-1)!.get("cursor")).toBe("v2"));
    // The old page's cursor never went out with the new filter.
    const stale = requests.filter(
      (params) => params.get("tag") === "VIP" && params.get("cursor") === "c2",
    );
    expect(stale).toEqual([]);
  });

  it("starts the next page at the top of the results", async () => {
    renderApp("/contacts");
    const user = userEvent.setup();
    const row = await screen.findByRole("row", { name: /Maya/ });
    const scroller = row.closest(".overflow-auto")!;
    scroller.scrollTop = 600;

    await user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("row", { name: /Theo/ });
    expect(scroller.scrollTop).toBe(0);
  });
});

describe("failures (R16)", () => {
  it("shows “Couldn’t load contacts” with the request ID, and Try again works", async () => {
    let calls = 0;
    server.use(
      http.get(LIST, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              { code: "INTERNAL", message: "Boom", requestId: "req-42" },
              { status: 500 },
            )
          : HttpResponse.json(
              page([contact({ firstName: "Back", lastName: "Again" })]),
            );
      }),
    );
    renderApp("/contacts");

    const alert = await screen.findByRole("alert");
    expect(
      within(alert).getByText("Couldn’t load contacts"),
    ).toBeInTheDocument();
    expect(within(alert).getByText("Boom")).toBeInTheDocument();
    expect(within(alert).getByText("req-42")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(
      within(alert).getByRole("button", { name: "Copy request ID" }),
    );
    expect(await navigator.clipboard.readText()).toBe("req-42");
    expect(
      within(alert).getByRole("button", { name: "Request ID copied" }),
    ).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("row", { name: /Back Again/ }),
    ).toBeInTheDocument();
  });

  it("returns to page 1 when the API refuses an old cursor", async () => {
    server.use(
      http.get(LIST, ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json(
              {
                code: "VALIDATION_FAILED",
                message: "Check the highlighted fields.",
                fieldErrors: { cursor: "This page link is out of date." },
              },
              { status: 400 },
            )
          : HttpResponse.json(
              page([contact({ firstName: "First", lastName: "Page" })]),
            ),
      ),
    );
    const app = renderApp("/contacts?cursor=stale");

    await waitFor(() => expect(app.query().has("cursor")).toBe(false));
    expect(
      await screen.findByRole("row", { name: /First Page/ }),
    ).toBeInTheDocument();
    expect(rows()).toHaveLength(1);
  });
});
