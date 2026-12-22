/** Each group's prefix, mounted once, as the API does with `app.use("/api/auth", …)`. */
const AUTH = "/auth";
const CONTACTS = "/contacts";
const TAGS = "/tags";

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
  contacts: {
    list: CONTACTS,
    companies: `${CONTACTS}/companies`,
    detail: (id: string) => `${CONTACTS}/${encodeURIComponent(id)}`,
    activity: (id: string) => `${CONTACTS}/${encodeURIComponent(id)}/activity`,
    tags: (id: string) => `${CONTACTS}/${encodeURIComponent(id)}/tags`,
    tag: (id: string, tagId: string) =>
      `${CONTACTS}/${encodeURIComponent(id)}/tags/${encodeURIComponent(tagId)}`,
  },
  tags: {
    list: TAGS,
    bulkAssign: `${TAGS}/bulk-assign`,
    bulkRemove: `${TAGS}/bulk-remove`,
  },
} as const;
