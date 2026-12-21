/** Every page address in the app. Links, redirects and the route table all use these. */
export const RoutePath = {
  home: "/",
  signIn: "/sign-in",
  signUp: "/sign-up",
  contacts: "/contacts",
} as const;

/** Pages that work signed out, and that a signed-in user is sent away from. */
export const PUBLIC_PATHS: readonly string[] = [
  RoutePath.signIn,
  RoutePath.signUp,
];
