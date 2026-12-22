import type { ContactListItem } from "@roster/shared";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiPath } from "@/api/paths";
import { queryKeys } from "@/api/queryKeys";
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
});
const dana = contact({ id: "c2", firstName: "Dana", lastName: "Wu" });

const DETAIL = `${API}${ApiPath.contacts.list}/:id`;

/** The PATCH requests the form sent. */
let sent: { body: unknown; ifMatch: string | null }[] = [];

/** Answers PATCH with the saved contact (version + 1), unless a test overrides it. */
function saveSucceeds(saved: ContactListItem = maya) {
  server.use(
    http.patch(DETAIL, async ({ request }) => {
      const body = (await request.json()) as Partial<ContactListItem>;
      sent.push({ body, ifMatch: request.headers.get("If-Match") });
      return HttpResponse.json({ ...saved, ...body, version: 2 });
    }),
  );
}

beforeEach(() => {
  sent = [];
  sessionStorage.clear();
  window.innerWidth = 1440;
  server.use(
    http.get(`${API}${ApiPath.contacts.list}`, () =>
      HttpResponse.json(page([maya, dana])),
    ),
    http.get(DETAIL, ({ params }) => {
      const found = [maya, dana].find((c) => c.id === params["id"]);
      return found
        ? HttpResponse.json(found)
        : HttpResponse.json({ code: "NOT_FOUND" }, { status: 404 });
    }),
    http.get(`${DETAIL}/activity`, () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  // TanStack Query remembers "offline" for the whole run: tell it we are back.
  window.dispatchEvent(new Event("online"));
});

/** Opens Maya's panel and switches it to edit mode. */
async function startEditing() {
  const app = renderApp("/contacts/c1");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const form = await screen.findByRole("form", { name: "Edit contact" });
  return { app, user, form };
}

async function typeInto(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  text: string,
) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  if (text) await user.type(field, text);
}

describe("editing a contact (R8)", () => {
  it("fills the fields in, focuses the first, and keeps Save off until something changes", async () => {
    await startEditing();
    expect(screen.getByLabelText("First name")).toHaveValue("Maya");
    expect(screen.getByLabelText("First name")).toHaveFocus();
    expect(screen.getByLabelText("Email")).toHaveValue("maya.patel@acme.io");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    // Tags and activity step aside while editing.
    expect(screen.queryByText("No activity yet.")).not.toBeInTheDocument();
  });

  it("sends only the changed fields with the version, then shows the result and a toast", async () => {
    saveSucceeds();
    const { user } = await startEditing();

    await typeInto(user, "Company", "Globex");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Maya Patel saved")).toBeInTheDocument();
    expect(sent).toEqual([{ body: { company: "Globex" }, ifMatch: '"1"' }]);
    expect(await screen.findByRole("button", { name: "Edit" })).toBeVisible();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    // The panel shows the saved value, not the old one.
    expect(screen.getAllByText("Globex").length).toBeGreaterThan(0);
  });

  it("saves against the version it started from, even if a refetch brings a newer one", async () => {
    saveSucceeds();
    const { app, user } = await startEditing();
    await typeInto(user, "Company", "Globex");

    server.use(
      http.get(DETAIL, () =>
        HttpResponse.json({ ...maya, company: "Initech", version: 5 }),
      ),
    );
    await act(() =>
      app.queryClient.invalidateQueries({ queryKey: ["contacts", "detail"] }),
    );
    expect(screen.getByLabelText("Company")).toHaveValue("Globex");

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({ body: { company: "Globex" }, ifMatch: '"1"' });
  });

  it("explains a name or company over the limit, and sends nothing", async () => {
    saveSucceeds();
    const { user } = await startEditing();
    await typeInto(user, "First name", "x".repeat(51));
    await typeInto(user, "Company", "x".repeat(101));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Use at most 50 characters")).toBeVisible();
    expect(screen.getByText("Use at most 100 characters")).toBeVisible();
    expect(sent).toEqual([]);
  });

  it("sends a cleared field as null", async () => {
    saveSucceeds();
    const { user } = await startEditing();
    await typeInto(user, "Phone", "");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toEqual({ phone: null });
  });

  it("puts each error next to its field and sends nothing", async () => {
    const { user } = await startEditing();

    await typeInto(user, "First name", "");
    await user.tab();
    expect(await screen.findByText("Enter a first name")).toBeInTheDocument();
    expect(screen.getByLabelText("First name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await typeInto(user, "Email", "not-an-email");
    await user.tab();
    expect(
      await screen.findByText("Enter an email like name@company.com"),
    ).toBeInTheDocument();

    await typeInto(user, "Phone", "12");
    await user.tab();
    expect(await screen.findByText("Enter 7 to 15 digits")).toBeInTheDocument();

    await typeInto(user, "Company", "   ");
    await user.tab();
    expect(await screen.findByText("Enter a company")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(sent).toHaveLength(0);
    // A failed save moves focus to the first invalid field.
    await waitFor(() =>
      expect(screen.getByLabelText("First name")).toHaveFocus(),
    );
  });
});

describe("the company field", () => {
  beforeEach(() => {
    server.use(
      http.get(`${API}${ApiPath.contacts.companies}`, ({ request }) => {
        const prefix = (
          new URL(request.url).searchParams.get("prefix") ?? ""
        ).toLowerCase();
        return HttpResponse.json(
          ["Acme Inc.", "Aperture", "Globex"].filter((name) =>
            name.toLowerCase().startsWith(prefix),
          ),
        );
      }),
    );
  });

  it("suggests matching companies as you type, and ↓ Enter picks one", async () => {
    saveSucceeds();
    const { user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });

    await user.clear(box);
    await user.type(box, "ap");
    const list = await screen.findByRole("listbox", {
      name: "Company suggestions",
    });
    await waitFor(() =>
      expect(
        within(list)
          .getAllByRole("option")
          .map((o) => o.textContent),
      ).toEqual(["Aperture"]),
    );
    expect(box).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{ArrowDown}");
    expect(
      within(list).getByRole("option", { name: "Aperture" }),
    ).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");

    expect(box).toHaveValue("Aperture");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(sent).toHaveLength(0); // Enter picked, it did not submit

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toEqual({ company: "Aperture" });
  });

  it("shows the suggestions on a click, before anything is typed", async () => {
    const { user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.clear(box);
    await user.tab();
    expect(box).toHaveAttribute("aria-expanded", "false");

    await user.click(box);
    const list = await screen.findByRole("listbox", {
      name: "Company suggestions",
    });
    await waitFor(() =>
      expect(within(list).getAllByRole("option")).toHaveLength(3),
    );
    expect(box).toHaveAttribute("aria-expanded", "true");
  });

  it("picks a suggestion with the mouse", async () => {
    const { user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.clear(box);
    await user.type(box, "g");
    await user.click(await screen.findByRole("option", { name: "Globex" }));
    expect(box).toHaveValue("Globex");
    expect(box).toHaveFocus();
  });

  it("hides the list when nothing matches, and keeps a new name as typed", async () => {
    saveSucceeds();
    const { user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.clear(box);
    await user.type(box, "Hooli");

    await waitFor(() => expect(box).toHaveAttribute("aria-expanded", "false"));
    expect(screen.queryByRole("option")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toEqual({ company: "Hooli" });
  });

  it("closes the list on Esc without closing the contact", async () => {
    const { app, user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.clear(box);
    await user.type(box, "a");
    await screen.findAllByRole("option");

    await user.keyboard("{Escape}");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(app.location()).toBe("/contacts/c1");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  const COMPANIES = `${API}${ApiPath.contacts.companies}`;

  it("says the companies are loading, and Esc closes only that (S12)", async () => {
    server.use(http.get(COMPANIES, () => delay("infinite")));
    const { app, user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    expect(screen.queryByText("Loading companies…")).toBeNull();

    await user.click(box);
    expect(await screen.findByText("Loading companies…")).toBeVisible();
    // There is nothing to pick yet, so the list itself is not open.
    expect(box).toHaveAttribute("aria-expanded", "false");

    await user.keyboard("{Escape}");
    expect(screen.queryByText("Loading companies…")).toBeNull();
    expect(app.location()).toBe("/contacts/c1");
    expect(box).toHaveFocus();
  });

  it("replaces the loader with the names", async () => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.get(COMPANIES, async () => {
        await held;
        return HttpResponse.json(["Acme Inc."]);
      }),
    );
    const { user } = await startEditing();
    await user.click(screen.getByRole("combobox", { name: "Company" }));
    await screen.findByText("Loading companies…");

    answer();
    expect(
      await screen.findByRole("option", { name: "Acme Inc." }),
    ).toBeVisible();
    expect(screen.queryByText("Loading companies…")).toBeNull();
  });

  it("hides the company loader when the browser goes offline mid-request", async () => {
    server.use(http.get(COMPANIES, () => delay("infinite")));
    const { user } = await startEditing();
    await user.click(screen.getByRole("combobox", { name: "Company" }));
    expect(await screen.findByText("Loading companies…")).toBeVisible();

    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    try {
      act(() => void window.dispatchEvent(new Event("offline")));
      expect(screen.queryByText("Loading companies…")).toBeNull();
    } finally {
      onLine.mockRestore();
      act(() => void window.dispatchEvent(new Event("online")));
    }
  });

  it("offers a retry after refreshing an empty company list fails", async () => {
    server.use(http.get(COMPANIES, () => HttpResponse.json([])));
    const { app, user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.click(box);
    const key = queryKeys.contacts.companies(maya.company!);
    await waitFor(() => expect(app.queryClient.getQueryData(key)).toEqual([]));

    server.use(
      http.get(COMPANIES, () =>
        HttpResponse.json({ code: "INTERNAL" }, { status: 500 }),
      ),
    );
    await act(() => app.queryClient.invalidateQueries({ queryKey: key }));
    expect(await screen.findByText(/Couldn’t load companies/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(box).not.toHaveAttribute("aria-invalid");
  });

  it("says when the companies can't load, and a typed one still saves (S12)", async () => {
    saveSucceeds();
    server.use(
      http.get(COMPANIES, () =>
        HttpResponse.json({ code: "INTERNAL" }, { status: 500 }),
      ),
    );
    const { user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.click(box);
    expect(
      await screen.findByText(
        "Couldn’t load companies. You can still type one.",
      ),
    ).toBeVisible();
    expect(box).not.toHaveAttribute("aria-invalid");

    await user.clear(box);
    await user.type(box, "Globex");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toEqual({ company: "Globex" });
  });

  it("reaches Try again by keyboard, which reopens the list with one request", async () => {
    let fail = true;
    let asked = 0;
    server.use(
      http.get(COMPANIES, () => {
        asked += 1;
        return fail
          ? HttpResponse.json({ code: "INTERNAL" }, { status: 500 })
          : HttpResponse.json(["Acme Inc."]);
      }),
    );
    const { user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.click(box);
    const retry = await screen.findByRole("button", { name: "Try again" });

    // Leaving the box closes the list, but not the way to try again.
    await user.tab();
    expect(retry).toHaveFocus();

    fail = false;
    asked = 0;
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("option", { name: "Acme Inc." }),
    ).toBeVisible();
    expect(asked).toBe(1);
    expect(box).toHaveFocus();
    expect(screen.queryByText(/Couldn’t load companies/)).toBeNull();
    expect(sent).toHaveLength(0);
  });

  it("shows only the field's own error when both apply", async () => {
    server.use(
      http.get(COMPANIES, () =>
        HttpResponse.json({ code: "INTERNAL" }, { status: 500 }),
      ),
    );
    const { user } = await startEditing();
    const box = screen.getByRole("combobox", { name: "Company" });
    await user.click(box);
    await screen.findByText(/Couldn’t load companies/);
    await user.clear(box);
    await user.tab();
    expect(await screen.findByText("Enter a company")).toBeVisible();
    expect(screen.queryByText(/Couldn’t load companies/)).toBeNull();
  });
});

describe("a failed save keeps the draft", () => {
  it("shows a taken email under the email field and focuses it (R9)", async () => {
    server.use(
      http.patch(DETAIL, () =>
        HttpResponse.json(
          {
            code: "EMAIL_TAKEN",
            message: "That email is already in use.",
            fieldErrors: { email: "Another contact already uses this email." },
          },
          { status: 409 },
        ),
      ),
    );
    const { user } = await startEditing();
    await typeInto(user, "Email", "Dana.Wu@Acme.io");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("Another contact already uses this email"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByLabelText("Email")).toHaveValue("Dana.Wu@Acme.io");
  });

  it("shows a banner on a network error, and Try again saves", async () => {
    server.use(http.patch(DETAIL, () => HttpResponse.error()));
    const { user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent(
      "Couldn’t save changes. Network error. Your edits are still here.",
    );
    expect(screen.getByLabelText("Company")).toHaveValue("Globex");

    saveSucceeds();
    await user.click(within(banner).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Maya Patel saved")).toBeInTheDocument();
  });

  it("freezes the fields while a save runs", async () => {
    let answer: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.patch(DETAIL, async () => {
        await gate;
        return HttpResponse.json({ ...maya, company: "Globex", version: 2 });
      }),
    );
    const { user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await screen.findByRole("button", { name: "Saving…" });
    for (const label of ["First name", "Email", "Company"]) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
    answer();
    expect(await screen.findByText("Maya Patel saved")).toBeInTheDocument();
  });

  it("keeps the form open when the session ends, and offers sign-in in a new tab (R18)", async () => {
    server.use(
      http.patch(DETAIL, () =>
        HttpResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 }),
      ),
    );
    const { app, user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    server.use(
      http.get(`${API}${ApiPath.auth.me}`, () =>
        HttpResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 }),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You’ve been signed out. Your edits are still here. Sign in again, then save.",
    );
    const signIn = screen.getByRole("link", { name: "Sign in" });
    expect(signIn).toHaveAttribute("target", "_blank");
    expect(signIn).toHaveAttribute(
      "href",
      "/sign-in?redirect=%2Fcontacts%2Fc1",
    );
    // Still on the contact, with the draft on screen.
    expect(app.location()).toBe("/contacts/c1");
    expect(screen.getByLabelText("Company")).toHaveValue("Globex");
  });

  it("does not redirect to sign-in when the session ends while editing", async () => {
    const { app, user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    server.use(
      http.get(`${API}${ApiPath.auth.me}`, () =>
        HttpResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 }),
      ),
    );
    act(() => void window.dispatchEvent(new Event("visibilitychange")));

    expect(await screen.findByText(/You’ve been signed out/)).toBeVisible();
    expect(app.location()).toBe("/contacts/c1");
    expect(screen.getByLabelText("Company")).toHaveValue("Globex");
  });

  it("pauses saving while offline", async () => {
    const { user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event("offline")));

    expect(screen.getByText("You’re offline. Saving is paused.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});

describe("leaving with unsaved edits (R10)", () => {
  it("asks before closing, with focus on Keep editing, and Esc keeps editing", async () => {
    const { app, user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    await typeInto(user, "Email", "m@acme.io");

    await user.click(screen.getByRole("link", { name: "Close contact" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Discard changes?",
    });
    expect(dialog).toHaveTextContent(
      "You changed Email and Company on Maya Patel.",
    );
    expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();
    expect(app.location()).toBe("/contacts/c1");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(app.location()).toBe("/contacts/c1");
    expect(screen.getByLabelText("Company")).toHaveValue("Globex");
  });

  it("discards the edits and leaves when told to", async () => {
    const { app, user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    await user.click(screen.getByRole("link", { name: "Close contact" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    await waitFor(() => expect(app.location()).toBe("/contacts"));
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("asks before opening another contact", async () => {
    const { app, user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    await user.click(await screen.findByRole("link", { name: "Dana Wu" }));

    await screen.findByRole("alertdialog");
    expect(app.location()).toBe("/contacts/c1");

    await user.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(app.location()).toBe("/contacts/c2"));
    expect(
      await screen.findByRole("heading", { name: "Dana Wu" }),
    ).toBeInTheDocument();
  });

  it("asks before browser Back leaves the contact", async () => {
    const { app, user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    await act(() => app.back());
    await screen.findByRole("alertdialog");
    expect(app.location()).toBe("/contacts/c1");
  });

  it("asks before signing out", async () => {
    let signedOut = false;
    server.use(
      http.post(`${API}${ApiPath.auth.signOut}`, () => {
        signedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = await startEditing();
    await typeInto(user, "Company", "Globex");
    await user.click(screen.getByRole("button", { name: /Rohan Mondal/ }));
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    await screen.findByRole("alertdialog");
    expect(signedOut).toBe(false);
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(signedOut).toBe(false);
    expect(screen.getByLabelText("Company")).toHaveValue("Globex");
    expect(rohan.name).toBe("Rohan Mondal");
  });

  it("asks the browser before a reload, only while there are edits", async () => {
    const { user } = await startEditing();
    const unload = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unload()).toBe(false);

    await typeInto(user, "Company", "Globex");
    expect(unload()).toBe(true);

    await typeInto(user, "Company", "Acme Inc.");
    expect(unload()).toBe(false);
  });

  it("Cancel leaves at once with no edits, and asks with edits", async () => {
    const { user } = await startEditing();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("button", { name: "Edit" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    await typeInto(user, "Company", "Globex");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));

    expect(await screen.findByRole("button", { name: "Edit" })).toBeVisible();
    expect(screen.getAllByText("Acme Inc.").length).toBeGreaterThan(0);
  });
});
