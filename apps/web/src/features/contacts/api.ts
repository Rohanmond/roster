import type { ContactListPage } from "@roster/shared";
import { api } from "@/api/client";
import { ApiPath } from "@/api/paths";
import type { ListParams } from "./listQuery";

/** The contacts endpoints. Plain async functions: no React, no cache. */
export const contactsApi = {
  list: (params: ListParams, signal?: AbortSignal) =>
    api.get<ContactListPage>(ApiPath.contacts.list, { params, signal }),
  companies: (prefix: string, signal?: AbortSignal) =>
    api.get<string[]>(ApiPath.contacts.companies, {
      params: { prefix },
      signal,
    }),
};
