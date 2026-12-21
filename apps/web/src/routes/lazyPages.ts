import { lazy } from "react";

/*
 * Each page, and the signed-in shell, is its own chunk: the sign-in screen
 * never downloads the table, and the list never downloads the auth forms.
 * `lazy` wants a default export, so each import picks the named one.
 */

export const AppShell = lazy(() =>
  import("@/components/layout/AppShell").then((m) => ({ default: m.AppShell })),
);

const loadContactsPage = () =>
  import("@/pages/ContactsPage").then((m) => ({ default: m.ContactsPage }));

export const ContactsPage = lazy(loadContactsPage);

/**
 * Starts downloading the list while sign-in or sign-up is still talking to
 * the API, so the list opens without waiting for its chunk. The browser
 * caches the module, so `lazy` later finds it ready.
 */
export function preloadContactsPage() {
  void loadContactsPage();
}

export const NotFoundPage = lazy(() =>
  import("@/pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })),
);

export const SignInPage = lazy(() =>
  import("@/pages/SignInPage").then((m) => ({ default: m.SignInPage })),
);

export const SignUpPage = lazy(() =>
  import("@/pages/SignUpPage").then((m) => ({ default: m.SignUpPage })),
);
