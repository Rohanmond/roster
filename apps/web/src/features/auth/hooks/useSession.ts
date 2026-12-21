import type { CurrentUser } from "@roster/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { authApi } from "../api";

/**
 * Who is signed in. One cache entry, read by the route guards and every
 * component that shows the user, so there is no second copy to go stale.
 */
export function useSession() {
  return useQuery({
    queryKey: queryKeys.session,
    queryFn: authApi.me,
    staleTime: 5_000,
    // If another tab signs in as someone else, this tab shows them on focus.
    refetchOnWindowFocus: "always",
  });
}

/**
 * Sign-in and sign-up write the user into the session entry. `GuestOnly`
 * sees the user and sends them on, so the forms never navigate themselves.
 */
function useSetSession() {
  const queryClient = useQueryClient();
  return (user: CurrentUser | null) =>
    queryClient.setQueryData(queryKeys.session, user);
}

export function useSignIn() {
  const setSession = useSetSession();
  return useMutation({ mutationFn: authApi.signIn, onSuccess: setSession });
}

export function useSignUp() {
  const setSession = useSetSession();
  return useMutation({ mutationFn: authApi.signUp, onSuccess: setSession });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.signOut,
    // Signed out either way: the API answers 204 even for a session already gone.
    // The session entry is set to null (not removed), so the guards watching it
    // re-render and send the user to sign-in. Every other cached record is
    // dropped, so the next person on this browser sees nothing.
    onSettled: () => {
      queryClient.setQueryData(queryKeys.session, null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== queryKeys.session[0],
      });
    },
  });
}
