import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useLocation, useParams } from "react-router";
import { queryKeys } from "@/api/queryKeys";
import { RoutePath } from "@/routePaths";
import { contactsApi } from "../api";
import { newestDetail, updateListRows } from "../cache/contactCache";

/** The id in `/contacts/:id`, or undefined on the plain list. */
export function useOpenContactId(): string | undefined {
  return useParams().id;
}

/**
 * One contact, for the panel. A fresher copy than the list row (someone else
 * saved since the list loaded) is copied into the row too, so the panel and
 * the table never disagree about the same contact. A fetch that finishes
 * after a save or a 412 never replaces their newer copy.
 */
export function useContact(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.contacts.detail(id),
    queryFn: async ({ signal }) => {
      const fetched = await contactsApi.get(id, signal);
      updateListRows(queryClient, fetched);
      return newestDetail(queryClient, fetched);
    },
  });
}

/** A contact's activity, newest first, 5 at a time, with "Show more". */
export function useActivity(id: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.contacts.activity(id),
    queryFn: ({ pageParam, signal }) =>
      contactsApi.activity(id, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
}

/**
 * Where "close" goes: the plain list with the same search, filters, sort and
 * page, so closing a contact never loses the user's place.
 */
export function useCloseContactLink() {
  const { search } = useLocation();
  return { pathname: RoutePath.contacts, search };
}

/**
 * When a contact closes, focus goes back to the link that opened it (the
 * name in its row, or its card), so keyboard users keep their place. The
 * list stays mounted under the panel on every width, so the link is there.
 */
export function useReturnFocusOnClose(openId: string | undefined) {
  const lastOpen = useRef<string | undefined>(undefined);

  useEffect(() => {
    const closed = lastOpen.current;
    lastOpen.current = openId;
    if (!closed || openId) return;
    document
      .querySelector<HTMLElement>(`[data-contact-link="${CSS.escape(closed)}"]`)
      ?.focus();
  }, [openId]);
}
