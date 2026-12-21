import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { rohan } from "@/test/fixtures";
import { API, server } from "@/test/server";
import { renderApp } from "@/test/renderApp";
import { ApiPath } from "@/api/paths";
import { queryKeys } from "@/api/queryKeys";

/** A tiny fake of the auth API: one user, one password, one session flag. */
let signedIn = false;
let signInCalls = 0;

beforeEach(() => {
  signedIn = false;
  signInCalls = 0;
  server.use(
    http.get(`${API}${ApiPath.auth.me}`, () =>
      signedIn
        ? HttpResponse.json(rohan)
        : HttpResponse.json(
            { code: "UNAUTHENTICATED", message: "Sign in." },
            { status: 401 },
          ),
    ),
    http.post(`${API}${ApiPath.auth.signIn}`, async ({ request }) => {
      signInCalls += 1;
      const body = (await request.json()) as {
        email: string;
        password: string;
      };
      if (body.email === rohan.email && body.password === "correct-horse") {
        signedIn = true;
        return HttpResponse.json(rohan);
      }
      return HttpResponse.json(
        { code: "UNAUTHENTICATED", message: "Email or password is incorrect." },
        { status: 401 },
      );
    }),
    http.post(`${API}${ApiPath.auth.signUp}`, () =>
      HttpResponse.json(
        {
          code: "EMAIL_TAKEN",
          message: "That email is already registered.",
          fieldErrors: { email: "That email is already registered." },
        },
        { status: 409 },
      ),
    ),
    http.post(`${API}${ApiPath.auth.signOut}`, () => {
      signedIn = false;
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

async function signInAs(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  return user;
}

describe("the return address (test 14)", () => {
  it("sends a signed-out user to sign-in, then back to the page they asked for", async () => {
    const { location } = renderApp("/contacts?q=maya&tag=VIP");
    await screen.findByRole("heading", { name: "Sign in to Roster" });
    const url = new URL(location(), "http://app.test");
    expect(url.pathname).toBe("/sign-in");
    expect(url.searchParams.get("redirect")).toBe("/contacts?q=maya&tag=VIP");

    await signInAs(rohan.email, "correct-horse");

    await waitFor(() => expect(location()).toBe("/contacts?q=maya&tag=VIP"));
    // The VIP quick view's title: the filters survived the trip through sign-in.
    expect(
      await screen.findByRole("heading", { name: "VIP" }),
    ).toBeInTheDocument();
  });

  it("ignores an outside address and goes to the contacts", async () => {
    const { location } = renderApp("/sign-in?redirect=//evil.example/steal");
    await signInAs(rohan.email, "correct-horse");
    await waitFor(() => expect(location()).toBe("/contacts"));
  });

  it("sends a signed-in user away from sign-in", async () => {
    signedIn = true;
    const { location } = renderApp("/sign-in");
    await screen.findByRole("heading", { name: "All contacts" });
    expect(location()).toBe("/contacts");
  });
});

describe("signing in", () => {
  it("shows one banner, keeps the email and clears the password", async () => {
    renderApp("/sign-in");
    await signInAs(rohan.email, "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email or password is incorrect",
    );
    expect(screen.getByLabelText("Email")).toHaveValue(rohan.email);
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("hides a shown password after a failed sign-in", async () => {
    renderApp("/sign-in");
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Email"), rohan.email);
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("alert");

    await user.type(screen.getByLabelText("Password"), "next-try");

    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("checks empty fields before calling the API", async () => {
    renderApp("/sign-in");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Enter your email")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(signInCalls).toBe(0);
  });
  it("locks the fields and the button while the request runs", async () => {
    server.use(
      http.post(`${API}${ApiPath.auth.signIn}`, async () => {
        await delay("infinite"); // never answers, so the form stays pending
        return HttpResponse.json(rohan);
      }),
    );
    renderApp("/sign-in");
    await signInAs(rohan.email, "correct-horse");

    await waitFor(() => expect(screen.getByLabelText("Email")).toBeDisabled());
    expect(screen.getByLabelText("Password")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
  });
});

describe("signing up", () => {
  it("drops the length hint once the password is long enough", async () => {
    renderApp("/sign-up");
    const user = userEvent.setup();
    const password = await screen.findByLabelText("Password");
    expect(screen.getByText("At least 10 characters")).toBeInTheDocument();

    await user.type(password, "long-enough");
    expect(
      screen.queryByText("At least 10 characters"),
    ).not.toBeInTheDocument();
    expect(password).not.toHaveAccessibleDescription();
  });

  it("asks for 10 characters before calling the API", async () => {
    renderApp("/sign-up");
    const user = userEvent.setup();
    // The rule is shown before any error.
    expect(
      await screen.findByText("At least 10 characters"),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Name"), "Maya Patel");
    await user.type(screen.getByLabelText("Email"), "maya@example.com");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("Use at least 10 characters"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("shows the email's own error when it is not the taken one", async () => {
    renderApp("/sign-up");
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Email"), "not-an-email");
    await user.tab();

    expect(
      await screen.findByText("Enter an email like name@company.com"),
    ).toBeInTheDocument();
  });

  it("puts a taken email on the email field, with a way to sign in", async () => {
    renderApp("/sign-up?redirect=%2Fcontacts%3Ftag%3DVIP");
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Name"), "Rohan");
    await user.type(screen.getByLabelText("Email"), "ROHAN@roster.dev");
    await user.type(screen.getByLabelText("Password"), "long-enough-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    const message = await screen.findByText(
      /An account with this email already exists/,
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      /An account with this email already exists/,
    );
    // The link keeps ?redirect, so signing in still returns to the VIP list.
    expect(
      within(message).getByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/sign-in?redirect=%2Fcontacts%3Ftag%3DVIP");

    // A different email is a new question: the message and its link go.
    await user.type(screen.getByLabelText("Email"), "x");
    await waitFor(() =>
      expect(
        screen.queryByText(/An account with this email already exists/),
      ).not.toBeInTheDocument(),
    );
  });
  it.each([
    [
      "a 400 with no field messages",
      400,
      {
        code: "VALIDATION_FAILED",
        message: "The request body is not valid JSON.",
      },
    ],
    [
      "a 400 for a field the form does not have",
      400,
      {
        code: "VALIDATION_FAILED",
        message: "Check the highlighted fields.",
        fieldErrors: { _: "Expected an object" },
      },
    ],
    [
      "a server error",
      500,
      { code: "INTERNAL", message: "Something went wrong." },
    ],
  ])(
    "never fails silently: %s shows the banner",
    async (_name, status, body) => {
      server.use(
        http.post(`${API}${ApiPath.auth.signUp}`, () =>
          HttpResponse.json(body, { status }),
        ),
      );
      renderApp("/sign-up");
      const user = userEvent.setup();
      await user.type(await screen.findByLabelText("Name"), "Rohan");
      await user.type(screen.getByLabelText("Email"), "new@roster.dev");
      await user.type(
        screen.getByLabelText("Password"),
        "long-enough-password",
      );
      await user.click(screen.getByRole("button", { name: "Create account" }));

      expect(
        await screen.findByText("Couldn’t create your account. Try again."),
      ).toBeInTheDocument();
    },
  );
});

describe("signing out", () => {
  it.each(["network failure", "unexpected 200"])(
    "locks contacts after %s, across reload, until a retry succeeds",
    async (failure) => {
      signedIn = true;
      server.use(
        http.post(
          API + ApiPath.auth.signOut,
          () =>
            failure === "network failure"
              ? HttpResponse.error()
              : HttpResponse.text("Unexpected response"),
          {
            once: true,
          },
        ),
      );
      const app = renderApp("/contacts");
      const user = userEvent.setup();
      await user.click(
        await screen.findByRole("button", { name: /Rohan Mondal/ }),
      );
      await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
      await screen.findByRole("button", { name: "Retry sign out" });
      expect(signedIn).toBe(true);
      expect(screen.queryByText("All contacts")).toBeNull();
      expect(app.queryClient.getQueryCache().getAll()).toHaveLength(0);
      app.unmount();

      const next = renderApp("/contacts");
      await user.click(
        await screen.findByRole("button", { name: "Retry sign out" }),
      );
      await waitFor(() => expect(next.location()).toMatch(/^\/sign-in/));
      expect(signedIn).toBe(false);
      expect(next.queryClient.getQueryData(queryKeys.session)).toBeNull();
    },
  );

  it("hides cached data when another tab starts signing out", async () => {
    signedIn = true;
    const app = renderApp("/contacts");
    await screen.findByRole("button", { name: /Rohan Mondal/ });
    const key = "roster-sign-out-pending";
    try {
      localStorage.setItem(key, "1");
      fireEvent(window, new StorageEvent("storage", { key, newValue: "1" }));
      await screen.findByRole("button", { name: "Retry sign out" });
      expect(app.queryClient.getQueryCache().getAll()).toHaveLength(0);
      signedIn = false;
      localStorage.removeItem(key);
      fireEvent(window, new StorageEvent("storage", { key, newValue: null }));
      await waitFor(() => expect(app.location()).toMatch(/^\/sign-in/));
    } finally {
      localStorage.removeItem(key);
    }
  });

  it("ends the session and returns to sign-in", async () => {
    signedIn = true;
    const { location, queryClient } = renderApp("/contacts");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: /Rohan Mondal/ }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => expect(location()).toMatch(/^\/sign-in/));
    expect(signedIn).toBe(false);
    expect(queryClient.getQueryData(queryKeys.session)).toBeNull();
  });
});
