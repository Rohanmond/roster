import type { CurrentUser, SignInInput, SignUpInput } from "@roster/shared";
import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, RequestError } from "@/api/client";
import { ApiPath } from "@/api/paths";
import { queryKeys } from "@/api/queryKeys";

/** The signed-in user, or null when signed out. */
export type Session = CurrentUser | null;

/**
 * One query owns "who is signed in". The route loaders and every component
 * read this same entry, so there is no second copy that could go stale.
 */
export const sessionQuery = queryOptions({
  queryKey: queryKeys.session,
  queryFn: async (): Promise<Session> => {
    try {
      return await api.get<CurrentUser>(ApiPath.auth.me);
    } catch (error) {
      // Signed out is an answer, not a failure.
      if (error instanceof RequestError && error.status === 401) return null;
      throw error;
    }
  },
  staleTime: 5_000,
  // If another tab signs in as someone else, this tab shows them on focus.
  refetchOnWindowFocus: "always",
});

/**
 * For the route loaders, which run before any component. Answers from the
 * cache while it is fresh (5 s), and asks `/auth/me` again once it is stale.
 * A failed check counts as signed out.
 */
export function loadSession(queryClient: QueryClient): Promise<Session> {
  return queryClient.query(sessionQuery).catch(() => null);
}

export function useSession() {
  return useQuery(sessionQuery);
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignInInput) =>
      api.post<CurrentUser>(ApiPath.auth.signIn, input),
    onSuccess: (user) => queryClient.setQueryData(sessionQuery.queryKey, user),
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignUpInput) =>
      api.post<CurrentUser>(ApiPath.auth.signUp, input),
    onSuccess: (user) => queryClient.setQueryData(sessionQuery.queryKey, user),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>(ApiPath.auth.signOut),
    // Drop every cached contact too, so the next person on this browser sees nothing.
    onSettled: () => {
      queryClient.clear();
      queryClient.setQueryData(sessionQuery.queryKey, null);
    },
  });
}
