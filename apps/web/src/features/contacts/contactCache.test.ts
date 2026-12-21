import type { ContactDetail, ContactListPage } from "@roster/shared";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { queryKeys } from "@/api/queryKeys";
import { contact, page } from "@/test/fixtures";
import {
  newestDetail,
  rememberContact,
  setContactTags,
  updateListRows,
} from "./contactCache";

const roha = contact({ id: "c1", firstName: "Roha", version: 3 });
const other = contact({ id: "c2", firstName: "Dana" });
const listKey = queryKeys.contacts.list({ sort: "created_desc" } as never);

function cacheWith(rows: ContactDetail[]) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(listKey, page(rows));
  return queryClient;
}

const rows = (queryClient: QueryClient) =>
  queryClient.getQueryData<ContactListPage>(listKey)?.items;

describe("updateListRows", () => {
  it("replaces a row with a newer version of the same contact", () => {
    const queryClient = cacheWith([roha, other]);
    updateListRows(queryClient, { ...roha, firstName: "Rohan", version: 4 });
    expect(rows(queryClient)?.map((r) => r.firstName)).toEqual([
      "Rohan",
      "Dana",
    ]);
  });

  it("keeps an unrelated list invalidated after a detail fetch", async () => {
    const queryClient = cacheWith([roha]);
    await queryClient.invalidateQueries({ queryKey: listKey });
    const before = queryClient.getQueryState(listKey);

    updateListRows(queryClient, other);

    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(listKey)?.dataUpdateCount).toBe(
      before?.dataUpdateCount,
    );
  });

  it("never lets an older or equal version replace a row", () => {
    const queryClient = cacheWith([roha]);
    updateListRows(queryClient, { ...roha, firstName: "Old", version: 2 });
    updateListRows(queryClient, { ...roha, firstName: "Same", version: 3 });
    expect(rows(queryClient)?.[0]?.firstName).toBe("Roha");
  });
});

describe("rememberContact", () => {
  it("updates the panel entry, but never with an older version", async () => {
    const queryClient = cacheWith([roha]);
    const key = queryKeys.contacts.detail("c1");
    queryClient.setQueryData(key, { ...roha, version: 5, firstName: "New" });

    await rememberContact(queryClient, { ...roha, version: 4 });
    expect(queryClient.getQueryData<ContactDetail>(key)?.firstName).toBe("New");

    await rememberContact(queryClient, {
      ...roha,
      version: 6,
      firstName: "Newer",
    });
    expect(queryClient.getQueryData<ContactDetail>(key)?.firstName).toBe(
      "Newer",
    );
    expect(rows(queryClient)?.[0]?.firstName).toBe("Newer");
  });
});

describe("newestDetail", () => {
  it("keeps a newer cached copy when an older fetch finishes late", () => {
    const queryClient = new QueryClient();
    const detailKey = queryKeys.contacts.detail(roha.id);
    // A GET for version 3 started, then a 412 stored version 4.
    queryClient.setQueryData(detailKey, { ...roha, version: 4 });
    expect(newestDetail(queryClient, roha).version).toBe(4);
    // A fetch that is as new or newer always wins.
    const fresh = { ...roha, firstName: "Rohan", version: 5 };
    expect(newestDetail(queryClient, fresh)).toBe(fresh);
    expect(newestDetail(new QueryClient(), roha)).toBe(roha);
  });
});

describe("setContactTags", () => {
  it("sets the row's tags, and leaves a list without the contact untouched", async () => {
    const queryClient = cacheWith([roha]);
    const otherKey = queryKeys.contacts.list({ sort: "name_asc" } as never);
    queryClient.setQueryData(otherKey, page([other]));
    await queryClient.invalidateQueries({ queryKey: otherKey });
    const before = queryClient.getQueryState(otherKey)?.dataUpdateCount;

    setContactTags(queryClient, roha.id, [{ id: "t4", name: "VIP" }]);

    expect(rows(queryClient)?.[0]?.tags).toEqual([{ id: "t4", name: "VIP" }]);
    expect(queryClient.getQueryState(otherKey)?.dataUpdateCount).toBe(before);
  });
});
