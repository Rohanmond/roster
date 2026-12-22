import type { ContactDetail, ContactListPage } from "@roster/shared";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { queryKeys } from "@/api/queryKeys";
import { contact, page } from "@/test/fixtures";
import {
  newestDetail,
  refreshAfterBulkTag,
  refreshTagList,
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

    await setContactTags(queryClient, roha.id, [{ id: "t4", name: "VIP" }]);

    expect(rows(queryClient)?.[0]?.tags).toEqual([{ id: "t4", name: "VIP" }]);
    expect(queryClient.getQueryState(otherKey)?.dataUpdateCount).toBe(before);
  });
});

describe("after a tag change", () => {
  it("restarts a list's first GET that was still pending, so its old answer can't win", async () => {
    const queryClient = new QueryClient();
    let calls = 0;
    const observer = new QueryObserver(queryClient, {
      queryKey: listKey,
      queryFn: () => {
        calls += 1;
        // The first answer never comes, like a slow first load.
        return calls === 1
          ? new Promise(() => {})
          : Promise.resolve(page([roha]));
      },
    });
    const stop = observer.subscribe(() => {});
    await Promise.resolve();
    expect(calls).toBe(1);

    await setContactTags(queryClient, roha.id, []);
    await waitForData(queryClient);

    expect(calls).toBe(2);
    stop();
  });

  it("keeps a removed tag gone when an older panel GET answers late", async () => {
    const vip = { id: "t4", name: "VIP" };
    const queryClient = new QueryClient();
    const key = queryKeys.contacts.detail(roha.id);
    queryClient.setQueryData(key, { ...roha, tags: [vip] });
    let answerOld: (value: ContactDetail) => void = () => {};
    let calls = 0;
    const observer = new QueryObserver(queryClient, {
      queryKey: key,
      queryFn: () => {
        calls += 1;
        // The reopen's GET is slow and still has VIP; the refetch after the
        // removal answers with the server's tags.
        return calls === 1
          ? new Promise<ContactDetail>((resolve) => (answerOld = resolve))
          : Promise.resolve({ ...roha, tags: [] });
      },
      staleTime: Infinity,
    });
    const stop = observer.subscribe(() => {});
    void observer.refetch();
    await Promise.resolve();

    await setContactTags(queryClient, roha.id, []);
    answerOld({ ...roha, tags: [vip] });
    await settle();

    expect(queryClient.getQueryData<ContactDetail>(key)?.tags).toEqual([]);
    stop();
  });

  it("refetches the panel, so a late single answer can't hide a bulk tag", async () => {
    const vip = { id: "t4", name: "VIP" };
    const lead = { id: "t1", name: "Lead" };
    const prospect = { id: "t3", name: "Prospect" };
    const queryClient = new QueryClient();
    const key = queryKeys.contacts.detail(roha.id);
    // The bulk refresh already brought Prospect in.
    queryClient.setQueryData(key, { ...roha, tags: [vip, lead, prospect] });
    const observer = new QueryObserver(queryClient, {
      queryKey: key,
      queryFn: () => Promise.resolve({ ...roha, tags: [vip, lead, prospect] }),
      staleTime: Infinity,
    });
    const stop = observer.subscribe(() => {});

    // The single add answers last, with the tags from before the bulk tag.
    await setContactTags(queryClient, roha.id, [vip, lead]);
    await settle();

    expect(queryClient.getQueryData<ContactDetail>(key)?.tags).toEqual([
      vip,
      lead,
      prospect,
    ]);
    stop();
  });

  it("restarts a pending first tag-list GET, so a new tag reaches the sidebar", async () => {
    const queryClient = new QueryClient();
    const partner = { id: "t9", name: "Partner" };
    let calls = 0;
    const observer = new QueryObserver(queryClient, {
      queryKey: queryKeys.tags,
      queryFn: () => {
        calls += 1;
        // The first GET is slow and answers with the list from before Partner.
        return calls === 1
          ? new Promise((resolve) => setTimeout(() => resolve([]), 20))
          : Promise.resolve([partner]);
      },
    });
    const stop = observer.subscribe(() => {});
    await Promise.resolve();

    await refreshTagList(queryClient);
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(queryClient.getQueryData(queryKeys.tags)).toEqual([partner]);
    stop();
  });

  it("refreshes only the lists and the tagged contacts after a bulk tag", async () => {
    const queryClient = cacheWith([roha]);
    const tagged = queryKeys.contacts.detail(roha.id);
    const untouched = queryKeys.contacts.detail(other.id);
    const companies = queryKeys.contacts.companies("ac");
    queryClient.setQueryData(tagged, roha);
    queryClient.setQueryData(untouched, other);
    queryClient.setQueryData(companies, ["Acme"]);

    await refreshAfterBulkTag(queryClient, [roha.id]);

    const stale = (key: readonly unknown[]) =>
      queryClient.getQueryState(key)?.isInvalidated;
    expect(stale(listKey)).toBe(true);
    expect(stale(tagged)).toBe(true);
    expect(stale(untouched)).toBe(false);
    expect(stale(companies)).toBe(false);
  });
});

/** Lets pending fetches and their cache writes finish. */
async function settle() {
  for (let i = 0; i < 5; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Waits until the list query holds data. */
async function waitForData(queryClient: QueryClient) {
  for (let i = 0; i < 20 && !queryClient.getQueryData(listKey); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
