import type { CurrentUser } from "@roster/shared";
import { screen, waitFor, within } from "@testing-library/vue";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { API, server } from "@/test/server";
import { renderApp } from "@/test/renderApp";
import { ApiPath } from "@/api/paths";
import { queryKeys } from "@/api/queryKeys";

const rohan: CurrentUser = {
  id: "u1",
  accountId: "a1",
  name: "Rohan Mondal",
  email: "rohan@roster.dev",
};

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
    const { router } = await renderApp("/contacts?q=maya&tag=VIP");
    expect(router.currentRoute.value.path).toBe("/sign-in");
    expect(router.currentRoute.value.query["redirect"]).toBe(
      "/contacts?q=maya&tag=VIP",
    );

    await signInAs(rohan.email, "correct-horse");

    await waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe(
        "/contacts?q=maya&tag=VIP",
      ),
    );
    expect(
      await screen.findByText("Signed in as Rohan Mondal."),
    ).toBeInTheDocument();
  });

  it("ignores an outside address and goes to the contacts", async () => {
    const { router } = await renderApp(
      "/sign-in?redirect=//evil.example/steal",
    );
    await signInAs(rohan.email, "correct-horse");
    await waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe("/contacts"),
    );
  });

  it("sends a signed-in user away from sign-in", async () => {
    signedIn = true;
    const { router } = await renderApp("/sign-in");
    expect(router.currentRoute.value.path).toBe("/contacts");
  });
});

describe("signing in", () => {
  it("shows one banner, keeps the email and clears the password", async () => {
    await renderApp("/sign-in");
    await signInAs(rohan.email, "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email or password is incorrect",
    );
    expect(screen.getByLabelText("Email")).toHaveValue(rohan.email);
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("checks empty fields before calling the API", async () => {
    await renderApp("/sign-in");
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
    await renderApp("/sign-in");
    await signInAs(rohan.email, "correct-horse");

    await waitFor(() => expect(screen.getByLabelText("Email")).toBeDisabled());
    expect(screen.getByLabelText("Password")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
  });
});

describe("signing up", () => {
  it("asks for 10 characters before calling the API", async () => {
    await renderApp("/sign-up");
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

  it("puts a taken email on the email field, with a way to sign in", async () => {
    await renderApp("/sign-up?redirect=%2Fcontacts%3Ftag%3DVIP");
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
    ).toHaveAttribute("href", "/sign-in?redirect=/contacts?tag=VIP");

    // A different email is a new question: the message and its link go.
    await user.type(screen.getByLabelText("Email"), "x");
    await waitFor(() =>
      expect(
        screen.queryByText(/An account with this email already exists/),
      ).not.toBeInTheDocument(),
    );
  });
});

describe("signing out", () => {
  it("ends the session and returns to sign-in", async () => {
    signedIn = true;
    const { router, queryClient } = await renderApp("/contacts");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: /Rohan Mondal/ }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    await waitFor(() =>
      expect(router.currentRoute.value.path).toBe("/sign-in"),
    );
    expect(signedIn).toBe(false);
    expect(queryClient.getQueryData(queryKeys.session)).toBeNull();
  });
});
