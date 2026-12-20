/** Each group's prefix, mounted once, as the API does with `app.use("/api/auth", …)`. */
const AUTH = "/auth";

/**
 * Every API path the app calls, relative to `${VITE_API_URL}/api`.
 * One place to read the API surface, and no path typed twice.
 */
export const ApiPath = {
  auth: {
    me: `${AUTH}/me`,
    signIn: `${AUTH}/sign-in`,
    signUp: `${AUTH}/sign-up`,
    signOut: `${AUTH}/sign-out`,
  },
} as const;
