/** Every page address in the app. Links, redirects and the route table all use these. */
export const RoutePath = {
  home: "/",
  signIn: "/sign-in",
  signUp: "/sign-up",
  contacts: "/contacts",
  /** The list with one contact open beside it (or over it, on smaller screens). */
  contact: "/contacts/:id",
} as const;

/** The address of one contact, for links and navigation. */
export function contactPath(id: string): string {
  return `${RoutePath.contacts}/${encodeURIComponent(id)}`;
}

/** Pages that work signed out, and that a signed-in user is sent away from. */
export const PUBLIC_PATHS: readonly string[] = [
  RoutePath.signIn,
  RoutePath.signUp,
];
