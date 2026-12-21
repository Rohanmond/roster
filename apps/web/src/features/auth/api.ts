import type { CurrentUser, SignInInput, SignUpInput } from "@roster/shared";
import { api, RequestError } from "@/api/client";
import { ApiPath } from "@/api/paths";

/** The auth endpoints. Plain async functions: no React, no cache. */
export const authApi = {
  /** The signed-in user, or null when signed out. */
  me: async (): Promise<CurrentUser | null> => {
    try {
      return await api.get<CurrentUser>(ApiPath.auth.me);
    } catch (error) {
      // Signed out is an answer, not a failure.
      if (error instanceof RequestError && error.status === 401) return null;
      throw error;
    }
  },
  signIn: (input: SignInInput) =>
    api.post<CurrentUser>(ApiPath.auth.signIn, input),
  signUp: (input: SignUpInput) =>
    api.post<CurrentUser>(ApiPath.auth.signUp, input),
  signOut: () => api.post<void>(ApiPath.auth.signOut),
};
