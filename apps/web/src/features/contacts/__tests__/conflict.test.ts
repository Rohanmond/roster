import type {
  ActivityItem,
  ContactListItem,
  FieldChange,
  VersionConflict,
} from "@roster/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ApiPath } from "@/api/paths";
import { queryKeys } from "@/api/queryKeys";
import { contact, page, rohan } from "@/test/fixtures";
import { renderApp } from "@/test/renderApp";
import { API, server } from "@/test/server";

const maya = contact({
  id: "c1",
  firstName: "Maya",
  lastName: "Patel",
  email: "maya@acme.io",
  phone: "(415) 555-0142",
  company: "Acme Inc.",
});

const dana = { id: "u2", name: "Dana" };
const DETAIL = `${API}${ApiPath.contacts.list}/:id`;

const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

function changeBy(
  actor: FieldChange["actor"],
  field: FieldChange["field"],
  from: string | null,
  to: string | null,
  at = ago(2),
): FieldChange {
  return { field, from, to, actor, at };
}

/** The 412 body: the latest contact (version 2 unless told) and who changed what. */
function stale(
  edits: Partial<ContactListItem>,
  changes: FieldChange[],
  version = 2,
): VersionConflict {
  return {
    code: "VERSION_CONFLICT",
    message: "Someone else saved this contact first.",
    current: { ...maya, ...edits, version },
    changes,
  };
}

let sent: { body: Record<string, unknown>; ifMatch: string | null }[] = [];

/**
 * PATCH answers each request with the next reply: a 412 body, or "ok" to
 * save onto the latest contact. Every request is recorded.
 */
function patchReplies(...replies: (VersionConflict | "ok" | Response)[]) {
  let latest = maya;
  server.use(
    http.patch(DETAIL, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push({ body, ifMatch: request.headers.get("If-Match") });
      const reply = replies.shift() ?? "ok";
      if (reply === "ok") {
        return HttpResponse.json({ ...latest, ...body, version: 9 });
      }
      if (reply instanceof Response) return reply;
      latest = reply.current;
      return HttpResponse.json(reply, { status: 412 });
    }),
  );
}

beforeEach(() => {
  sent = [];
  sessionStorage.clear();
  window.innerWidth = 1440;
  server.use(
    // Listed before DETAIL, which would otherwise match "/contacts/companies".
    http.get(`${API}${ApiPath.contacts.companies}`, () =>
      HttpResponse.json([]),
    ),
    http.get(`${API}${ApiPath.contacts.list}`, () =>
      HttpResponse.json(page([maya])),
    ),
    http.get(DETAIL, () => HttpResponse.json(maya)),
    http.get(`${DETAIL}/activity`, () =>
      HttpResponse.json({ items: [], nextCursor: null }),
    ),
  );
});

type User = ReturnType<typeof userEvent.setup>;

async function type(user: User, label: string, text: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  if (text) await user.type(field, text);
}

/** Edits Company and Email, then saves into whatever PATCH answers. */
async function saveIntoConflict() {
  const app = renderApp("/contacts/c1");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  await type(user, "Company", "Acme Corporation");
  await type(user, "Email", "maya@acmecorp.io");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByRole("heading", { name: "Review changes" });
  return { app, user };
}

const danaEdits = stale({ company: "Acme Holdings", phone: "(415) 555-0198" }, [
  changeBy(dana, "company", "Acme Inc.", "Acme Holdings"),
  changeBy(dana, "phone", "(415) 555-0142", "(415) 555-0198"),
]);

describe("the conflict review (R11, test 5)", () => {
  it.each([
    ["missing contact", { ...danaEdits, current: null }],
    ["unexpected code", { ...danaEdits, code: "EMAIL_TAKEN" }],
    [
      "another contact",
      { ...danaEdits, current: { ...danaEdits.current, id: "c2" } },
    ],
    ["unchanged version", { ...danaEdits, current: maya }],
    [
      "invalid field",
      { ...danaEdits, changes: [{ ...danaEdits.changes[0], field: "id" }] },
    ],
  ] as const)("preserves the draft and cache on a 412 with %s", async (_, body) => {
    patchReplies(HttpResponse.json(body, { status: 412 }), "ok");
    const app = renderApp("/contacts/c1");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    await type(user, "Company", "My company");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByLabelText("Company")).toHaveValue("My company");
    const { detail } = queryKeys.contacts;
    expect(app.queryClient.getQueryData(detail("c1"))).toEqual(maya);
    expect(app.queryClient.getQueryData(detail("c2"))).toBeUndefined();
    await user.click(retry);
    await screen.findByText(/Maya Patel saved/);
    expect(sent[1]).toEqual({ body: { company: "My company" }, ifMatch: '"1"' });
  });

  it("keeps the chosen value if the next 412 has invalid change history", async () => {
    const invalid = {
      ...danaEdits,
      current: { ...danaEdits.current, version: 3 },
      changes: [{ ...danaEdits.changes[0], actor: null }],
    };
    patchReplies(danaEdits, HttpResponse.json(invalid, { status: 412 }), "ok");
    const { user } = await saveIntoConflict();
    const mine = screen.getByRole("radio", { name: /Your edit/ });
    await user.click(mine);
    await user.click(screen.getByRole("button", { name: "Save merged contact" }));
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(mine).toBeChecked();
    await user.click(retry);
    await screen.findByText(/Changes saved/);
    expect(sent[2]).toEqual(sent[1]);
  });

  it("keeps the draft, shows only the contested field, and saves with the new version", async () => {
    patchReplies(danaEdits, "ok");
    const { user } = await saveIntoConflict();

    // Nothing was lost, and the banner has focus.
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Dana updated this contact while you were editing.",
    );
    expect(alert).toHaveTextContent(
      "Your draft is safe. Choose what to keep for the fields you both changed.",
    );
    expect(alert.parentElement).toHaveFocus();

    // Only Company is contested. Email is mine alone, Phone is Dana's alone.
    expect(screen.getByRole("radiogroup", { name: "Company" })).toBeVisible();
    expect(screen.queryByRole("radiogroup", { name: "Email" })).toBeNull();
    expect(screen.getByText("Was: Acme Inc.")).toBeVisible();
    expect(screen.getByText("0 of 1 resolved")).toBeVisible();
    expect(
      screen.getByText(/Kept Dana’s new phone: \(415\) 555-0198/),
    ).toBeVisible();

    // Nothing is preselected, so Save stays off.
    const save = screen.getByRole("button", { name: "Save merged contact" });
    expect(save).toBeDisabled();
    const group = screen.getByRole("radiogroup", { name: "Company" });
    expect(
      within(group)
        .getAllByRole("radio")
        .every((r) => !(r as HTMLInputElement).checked),
    ).toBe(true);
    expect(within(group).getByText(/Dana’s edit/)).toBeVisible();
    expect(within(group).getByText("2 min ago")).toBeVisible();

    await user.click(within(group).getByRole("radio", { name: /Your edit/ }));
    expect(screen.getByText("1 of 1 resolved")).toBeVisible();
    await user.click(save);

    expect(
      await screen.findByText(
        "Changes saved. We also kept Dana’s update to Phone.",
      ),
    ).toBeVisible();
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual({
      body: { company: "Acme Corporation", email: "maya@acmecorp.io" },
      ifMatch: '"1"',
    });
    // The second save is checked against the latest version, and carries
    // only what still differs from it.
    expect(sent[1]).toEqual({
      body: { company: "Acme Corporation", email: "maya@acmecorp.io" },
      ifMatch: '"2"',
    });
    expect(await screen.findByRole("button", { name: "Edit" })).toBeVisible();
  });

  it("sends nothing for a field when their value is picked", async () => {
    patchReplies(danaEdits, "ok");
    const { user } = await saveIntoConflict();
    await user.click(screen.getByRole("radio", { name: /Dana’s edit/ }));
    await user.click(
      screen.getByRole("button", { name: "Save merged contact" }),
    );
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.body).toEqual({ email: "maya@acmecorp.io" });
  });

  it("skips the choices when nothing clashes, and shows what was merged", async () => {
    const onlyPhone = stale({ phone: "(415) 555-0198" }, [
      changeBy(dana, "phone", "(415) 555-0142", "(415) 555-0198"),
    ]);
    patchReplies(onlyPhone, "ok");
    const { user } = await saveIntoConflict();

    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Nothing you changed clashes, so we merged both.",
    );
    expect(
      screen.getByText(/Your changes to Email and Company stay/),
    ).toBeVisible();
    const save = screen.getByRole("button", { name: "Save merged contact" });
    expect(save).toBeEnabled();
    await user.click(save);
    await screen.findByText(
      "Changes saved. We also kept Dana’s update to Phone.",
    );
    expect(sent[1]?.ifMatch).toBe('"2"');
  });

  it("takes a typed value, with the form's validation, and keeps Save off while it is invalid", async () => {
    const both = stale({ email: "m.patel@acme.io" }, [
      changeBy(dana, "email", "maya@acme.io", "m.patel@acme.io"),
    ]);
    patchReplies(both, "ok");
    const { user } = await saveIntoConflict();

    const group = screen.getByRole("radiogroup", { name: "Email" });
    await user.click(
      within(group).getByRole("radio", { name: "Enter a different value" }),
    );
    const save = screen.getByRole("button", { name: "Save merged contact" });
    await user.type(screen.getByLabelText("Different value for email"), "nope");
    expect(
      await screen.findByText("Enter an email like name@company.com"),
    ).toBeVisible();
    expect(save).toBeDisabled();

    await type(user, "Different value for email", "maya@new.io");
    expect(save).toBeEnabled();
    await user.click(save);
    await screen.findByText(/Changes saved/);
    expect(sent[1]?.body).toEqual({
      email: "maya@new.io",
      company: "Acme Corporation",
    });
  });

  it("starts the review again when the merged save conflicts a second time", async () => {
    const third = stale(
      { company: "Acme Group", phone: "(415) 555-0198" },
      [changeBy(dana, "company", "Acme Holdings", "Acme Group")],
      3,
    );
    patchReplies(danaEdits, third, "ok");
    const { user } = await saveIntoConflict();
    await user.click(screen.getByRole("radio", { name: /Your edit/ }));
    await user.click(
      screen.getByRole("button", { name: "Save merged contact" }),
    );

    // The same screen again, now against version 3, with nothing preselected.
    await screen.findByText("0 of 1 resolved");
    expect(screen.getByText("Was: Acme Holdings")).toBeVisible();
    expect(
      within(screen.getByRole("radiogroup", { name: "Company" })).getByText(
        "Acme Group",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("radio", { name: /Your edit/ }));
    await user.click(
      screen.getByRole("button", { name: "Save merged contact" }),
    );
    await screen.findByText(/Changes saved/);
    expect(sent.map((s) => s.ifMatch)).toEqual(['"1"', '"2"', '"3"']);
  });

  it("won't send through Try again while a choice is unresolved", async () => {
    const down = HttpResponse.json({ code: "INTERNAL" }, { status: 503 });
    patchReplies(danaEdits, down as unknown as Response, "ok");
    const { user } = await saveIntoConflict();
    await user.click(screen.getByRole("radio", { name: /Your edit/ }));
    await user.click(
      screen.getByRole("button", { name: "Save merged contact" }),
    );
    const retry = await screen.findByRole("button", { name: "Try again" });

    // Company goes back to unresolved: a different value, left blank.
    await user.click(
      screen.getByRole("radio", { name: "Enter a different value" }),
    );
    expect(retry).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Save merged contact" }),
    ).toBeDisabled();
    await user.click(retry);
    expect(sent).toHaveLength(2);
  });

  it("freezes the choices while the merged save runs", async () => {
    patchReplies(danaEdits);
    const { user } = await saveIntoConflict();
    let answer: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.patch(DETAIL, async () => {
        await gate;
        return HttpResponse.json({ ...danaEdits.current, version: 9 });
      }),
    );
    await user.click(screen.getByRole("radio", { name: /Your edit/ }));
    await user.click(
      screen.getByRole("button", { name: "Save merged contact" }),
    );

    await screen.findByRole("button", { name: "Saving…" });
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).toBeDisabled();
    }
    answer();
    await screen.findByText(/Changes saved/);
  });

  it("puts a duplicate email on the email field and keeps the draft", async () => {
    const taken = HttpResponse.json(
      {
        code: "EMAIL_TAKEN",
        message: "That email is already in use.",
        fieldErrors: { email: "Another contact already uses this email." },
      },
      { status: 409 },
    );
    patchReplies(danaEdits, taken as unknown as Response, "ok");
    const { user } = await saveIntoConflict();
    await user.click(screen.getByRole("radio", { name: /Your edit/ }));
    await user.click(
      screen.getByRole("button", { name: "Save merged contact" }),
    );

    const email = await screen.findByLabelText("Email");
    expect(email).toHaveValue("maya@acmecorp.io");
    expect(
      screen.getByText("Another contact already uses this email"),
    ).toBeVisible();
    expect(screen.getByRole("radiogroup", { name: "Company" })).toBeVisible();
    // The refused email can't be sent again as it is.
    expect(
      screen.getByRole("button", { name: "Save merged contact" }),
    ).toBeDisabled();

    await type(user, "Email", "maya@free.io");
    await user.click(
      screen.getByRole("button", { name: "Save merged contact" }),
    );
    await screen.findByText(/Changes saved/);
    expect(sent.at(-1)?.body["email"]).toBe("maya@free.io");
  });

  it("names the other tab when the conflicting save was your own", async () => {
    const mine = { id: rohan.id, name: rohan.name };
    patchReplies(
      stale({ company: "Acme Holdings" }, [
        changeBy(mine, "company", "Acme Inc.", "Acme Holdings"),
      ]),
    );
    await saveIntoConflict();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "You updated this contact in another tab.",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "fields you changed twice",
    );
    expect(screen.getByText(/Your edit in another tab/)).toBeVisible();
  });

  it("shows a cleared value as blank", async () => {
    patchReplies(
      stale({ company: null }, [changeBy(dana, "company", "Acme Inc.", null)]),
    );
    await saveIntoConflict();
    const group = screen.getByRole("radiogroup", { name: "Company" });
    expect(within(group).getByText("blank")).toBeVisible();
  });

  it("drops the draft only on Discard my edits, after asking", async () => {
    patchReplies(danaEdits);
    const { user } = await saveIntoConflict();

    await user.click(screen.getByRole("button", { name: "Discard my edits" }));
    await screen.findByRole("alertdialog", { name: "Discard changes?" });
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(
      screen.getByRole("heading", { name: "Review changes" }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Discard my edits" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    expect(await screen.findByRole("button", { name: "Edit" })).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  it("restarts pending list and activity requests after a 412", async () => {
    // A deep link can open the editor before either initial GET has finished.
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const edit: ActivityItem = {
      id: "a1",
      type: "CONTACT_UPDATED",
      payload: {
        changes: { company: { from: maya.company, to: danaEdits.current.company } },
      },
      actor: dana,
      contactVersion: danaEdits.current.version,
      createdAt: ago(2),
    };
    let listCalls = 0;
    let activityCalls = 0;
    server.use(
      http.get(`${API}${ApiPath.contacts.list}`, async () => {
        const first = ++listCalls === 1;
        if (first) await pending;
        return HttpResponse.json(page([first ? maya : danaEdits.current]));
      }),
      http.get(`${DETAIL}/activity`, async () => {
        const first = ++activityCalls === 1;
        if (first) await pending;
        return HttpResponse.json({ items: first ? [] : [edit], nextCursor: null });
      }),
    );
    patchReplies(danaEdits);
    const { user, app } = await saveIntoConflict();
    release();
    await user.click(screen.getByRole("button", { name: "Discard my edits" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
    expect([listCalls, activityCalls]).toEqual([2, 2]);
    const row = await screen.findByRole("row", { current: true });
    expect(row).toHaveTextContent("Acme Holdings");
    const activity = await screen.findByRole("region", { name: "Recent activity" });
    expect(activity).toHaveTextContent("Dana");
    expect(activity).toHaveTextContent("Acme Holdings");
  });

  it("shows the other person's change after a discard, in the panel, the row and the activity", async () => {
    let activityCalls = 0;
    let listCalls = 0;
    server.use(
      http.get(`${DETAIL}/activity`, () => {
        activityCalls += 1;
        return HttpResponse.json({ items: [], nextCursor: null });
      }),
      // The server's list, which after Dana's save holds her version.
      http.get(`${API}${ApiPath.contacts.list}`, () => {
        listCalls += 1;
        return HttpResponse.json(
          page([listCalls === 1 ? maya : danaEdits.current]),
        );
      }),
    );
    patchReplies(danaEdits);
    const { user } = await saveIntoConflict();
    // The 412 asked the list again: Dana's change can move Maya out of a
    // filter or a search, which swapping the row can't show.
    await waitFor(() => expect(listCalls).toBe(2));

    await user.click(screen.getByRole("button", { name: "Discard my edits" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));

    const panel = screen.getByRole("region", { name: "Contact details" });
    expect(await within(panel).findByText("(415) 555-0198")).toBeVisible();
    expect(within(panel).getAllByText("Acme Holdings").length).toBeGreaterThan(
      0,
    );
    expect(screen.getByRole("row", { current: true })).toHaveTextContent(
      "Acme Holdings",
    );
    // The activity asked again after the 412, so it can show Dana's entry.
    await waitFor(() => expect(activityCalls).toBe(2));
  });
});
