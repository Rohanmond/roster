import type { ContactDetail, ContactListPage } from "@roster/shared";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { queryKeys } from "@/api/queryKeys";
import { contact, page } from "@/test/fixtures";
import { rememberContact, updateListRows } from "./contactCache";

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

  it("never lets an older or equal version replace a row", () => {
    const queryClient = cacheWith([roha]);
    updateListRows(queryClient, { ...roha, firstName: "Old", version: 2 });
    updateListRows(queryClient, { ...roha, firstName: "Same", version: 3 });
    expect(rows(queryClient)?.[0]?.firstName).toBe("Roha");
  });
});

describe("rememberContact", () => {
  it("updates the panel entry, but never with an older version", () => {
    const queryClient = cacheWith([roha]);
    const key = queryKeys.contacts.detail("c1");
    queryClient.setQueryData(key, { ...roha, version: 5, firstName: "New" });

    rememberContact(queryClient, { ...roha, version: 4 });
    expect(queryClient.getQueryData<ContactDetail>(key)?.firstName).toBe("New");

    rememberContact(queryClient, { ...roha, version: 6, firstName: "Newer" });
    expect(queryClient.getQueryData<ContactDetail>(key)?.firstName).toBe(
      "Newer",
    );
    expect(rows(queryClient)?.[0]?.firstName).toBe("Newer");
  });
});
