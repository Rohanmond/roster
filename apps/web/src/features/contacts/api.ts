import {
  type ActivityPage,
  type ContactDetail,
  type ContactListPage,
  ErrorCode,
  type UpdateContactInput,
  type VersionConflict,
  versionConflictSchema,
} from "@roster/shared";
import { api, RequestError } from "@/api/client";
import { ApiPath } from "@/api/paths";
import type { ListParams } from "./utils/listQuery";

/** Only a validated 412 can replace cached data or start a merge. */
export class ContactConflictError extends RequestError {
  constructor(readonly conflict: VersionConflict) {
    super(412, conflict);
  }
}

/** The contacts endpoints. Plain async functions: no React, no cache. */
export const contactsApi = {
  list: (params: ListParams, signal?: AbortSignal) =>
    api.get<ContactListPage>(ApiPath.contacts.list, { params, signal }),
  get: (id: string, signal?: AbortSignal) =>
    api.get<ContactDetail>(ApiPath.contacts.detail(id), { signal }),
  /** Saves changed fields only. `If-Match` carries the version that was edited. */
  async update(id: string, version: number, input: UpdateContactInput) {
    try {
      return await api.patch<ContactDetail>(ApiPath.contacts.detail(id), input, {
        headers: { "If-Match": `"${version}"` },
      });
    } catch (error) {
      if (!(error instanceof RequestError) || error.status !== 412) throw error;
      const result = versionConflictSchema.safeParse(error.body);
      if (
        result.success &&
        result.data.current.id === id &&
        result.data.current.version > version
      ) {
        throw new ContactConflictError(result.data);
      }
      // Don't use a malformed response as a field error or a sign-out signal.
      throw new RequestError(412, {
        code: ErrorCode.INTERNAL,
        requestId: error.requestId,
      });
    }
  },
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
