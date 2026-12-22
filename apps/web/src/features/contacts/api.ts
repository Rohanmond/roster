import type {
  ActivityPage,
  ContactDetail,
  ContactListPage,
  UpdateContactInput,
} from "@roster/shared";
import { api } from "@/api/client";
import { ApiPath } from "@/api/paths";
import type { ListParams } from "./utils/listQuery";

/** The contacts endpoints. Plain async functions: no React, no cache. */
export const contactsApi = {
  list: (params: ListParams, signal?: AbortSignal) =>
    api.get<ContactListPage>(ApiPath.contacts.list, { params, signal }),
  get: (id: string, signal?: AbortSignal) =>
    api.get<ContactDetail>(ApiPath.contacts.detail(id), { signal }),
  /** Saves changed fields only. `If-Match` carries the version that was edited. */
  update: (id: string, version: number, input: UpdateContactInput) =>
    api.patch<ContactDetail>(ApiPath.contacts.detail(id), input, {
      headers: { "If-Match": `"${version}"` },
    }),
  activity: (id: string, cursor: string | null, signal?: AbortSignal) =>
    api.get<ActivityPage>(ApiPath.contacts.activity(id), {
      params: cursor ? { cursor } : {},
      signal,
    }),
  companies: (prefix: string, signal?: AbortSignal) =>
    api.get<string[]>(ApiPath.contacts.companies, {
      params: { prefix },
      signal,
    }),
};
