import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { RoutePath } from "@/routePaths";
import { useSession, useSignOut } from "./useSession";

/** "Maya Patel" becomes "MP". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
}

export function useAccountMenu() {
  const { data: user } = useSession();
  const signOutMutation = useSignOut();
  const router = useRouter();
  const open = ref(false);

  async function signOut() {
    open.value = false;
    // Sign-out answers 204 even when the session is already gone, and the cache
    // is cleared either way, so leaving is safe whatever happens.
    await signOutMutation.mutateAsync().catch(() => undefined);
    await router.push(RoutePath.signIn);
  }

  return {
    user,
    initials: computed(() => (user.value ? initials(user.value.name) : "")),
    open,
    signOut,
    isSigningOut: signOutMutation.isPending,
  };
}
