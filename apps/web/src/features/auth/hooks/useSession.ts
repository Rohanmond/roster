import { createContext, useContext, useEffect, useState } from "react";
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

const KEY = "roster-sign-out-pending";
export const SignOutContext = createContext<(() => void) | null>(null);

export function useSignOut() {
  const signOut = useContext(SignOutContext);
  if (!signOut) throw new Error("Missing SignOutBoundary");
  return signOut;
}

// Only a UI flag. The API owns the HttpOnly cookie and the session.
function readPending() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function rememberPending(pending: boolean) {
  try {
    if (pending) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage may be unavailable. The open tab still stays locked in memory.
  }
}

/** Keep the routes (including /me) unmounted until the sign-out is confirmed. */
export function useSignOutGuard() {
  const client = useQueryClient();
  const [locked, setLocked] = useState(readPending);
  const { mutate, isPending } = useMutation({
    mutationFn: authApi.signOut,
    // Offline attempts should show the retry screen rather than pause forever.
    networkMode: "always",
    onSuccess() {
      client.clear();
      client.setQueryData(queryKeys.session, null);
      rememberPending(false);
      setLocked(false);
    },
  });

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== KEY) return;
      client.clear();
      const pending = readPending();
      if (!pending) client.setQueryData(queryKeys.session, null);
      setLocked(pending);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [client]);

  function signOut() {
    rememberPending(true);
    setLocked(true);
    client.clear();
    mutate();
  }

  return { signOut, locked, isPending };
}
