import { describe, expect, it } from "vitest";
import {
  type ListState,
  type SortDir,
  type SortKey,
  allContactsLink,
  defaultDir,
  filterCount,
  listKey,
  nextDir,
  noResultsMessage,
  parseListQuery,
  quickViewLinks,
  sortLabel,
  tagViewLinks,
  toApiParams,
  toSearch,
  toSearchParams,
  withTags,
} from "./listQuery";

/** Builds the query string the way a browser would hand it over. */
const url = (search: string) => new URLSearchParams(search);

/** The default list: no search, no filters, newest first. */
const plain: ListState = {
  q: "",
  tags: [],
  company: "",
  sort: "created",
  dir: "desc",
  cursor: null,
};

describe("allContactsLink", () => {
  it("is active with no tag filter, and clears tags when followed", () => {
    expect(allContactsLink(plain)).toEqual({
      label: "All contacts",
      search: "",
      active: true,
    });
    expect(allContactsLink({ ...plain, tags: ["VIP"] }).active).toBe(false);
  });
});

describe("defaultDir", () => {
  it("is newest first for created, and A–Z for name", () => {
    expect(defaultDir("created")).toBe("desc");
    expect(defaultDir("name")).toBe("asc");
  });
});

describe("filterCount", () => {
  it("counts each tag and the company, not the search", () => {
    expect(filterCount(plain)).toBe(0);
    expect(filterCount({ ...plain, q: "jo" })).toBe(0);
    expect(
      filterCount({ ...plain, tags: ["VIP", "Lead"], company: "Acme" }),
    ).toBe(3);
  });
});

describe("listKey", () => {
  it("ignores the cursor and the order of tags", () => {
    const a = listKey({ ...plain, tags: ["VIP", "Lead"], cursor: "c1" });
    const b = listKey({ ...plain, tags: ["Lead", "VIP"], cursor: null });
    expect(a).toBe(b);
  });

  it("differs when the search differs", () => {
    expect(listKey({ ...plain, q: "jo" })).not.toBe(
      listKey({ ...plain, q: "john" }),
    );
  });
});

const state = (sort: SortKey, dir: SortDir): ListState => ({
  ...plain,
  sort,
  dir,
});

describe("nextDir", () => {
  it("flips the direction of the column already sorted", () => {
    expect(nextDir("name", state("name", "asc"))).toBe("desc");
    expect(nextDir("name", state("name", "desc"))).toBe("asc");
  });

  it("starts a new column at its natural direction", () => {
    expect(nextDir("created", state("name", "asc"))).toBe("desc");
    expect(nextDir("name", state("created", "desc"))).toBe("asc");
  });
});

describe("noResultsMessage", () => {
  it("is null when nothing narrows the list", () => {
    expect(noResultsMessage(plain)).toBeNull();
    expect(noResultsMessage({ ...plain, q: "j" })).toBeNull();
  });

  it("names the search, the filters, or both", () => {
    expect(noResultsMessage({ ...plain, q: "acme" })).toBe(
      "No contacts match “acme”.",
    );
    expect(noResultsMessage({ ...plain, tags: ["VIP"] })).toBe(
      "No contacts match 1 filter.",
    );
    expect(
      noResultsMessage({ ...plain, q: "acme", tags: ["VIP"], company: "Acme" }),
    ).toBe("No contacts match “acme” with 2 filters.");
  });
});

describe("parseListQuery", () => {
  it("gives the defaults for an empty URL", () => {
    expect(parseListQuery(url(""))).toEqual(plain);
  });

  it("reads every field, and one tag or several", () => {
    expect(
      parseListQuery(
        url(
          "q=+john+&tag=VIP&tag=Lead&company=Acme&sort=name&dir=desc&cursor=abc",
        ),
      ),
    ).toEqual({
      q: "john",
      tags: ["VIP", "Lead"],
      company: "Acme",
      sort: "name",
      dir: "desc",
      cursor: "abc",
    });
    expect(parseListQuery(url("tag=VIP")).tags).toEqual(["VIP"]);
  });

  it("falls back to the default for a value it does not know", () => {
    const state = parseListQuery(url("sort=email&dir=sideways"));
    expect(state.sort).toBe("created");
    expect(state.dir).toBe("desc");
  });

  it("gives name sort A–Z when no direction is set", () => {
    expect(parseListQuery(url("sort=name")).dir).toBe("asc");
  });

  it("drops a repeated tag", () => {
    expect(parseListQuery(url("tag=VIP&tag=VIP")).tags).toEqual(["VIP"]);
  });
});

describe("quickViewLinks", () => {
  it("lists All contacts first, then each quick view A–Z by tag", () => {
    expect(quickViewLinks(plain).map((link) => link.label)).toEqual([
      "All contacts",
      "Customer",
      "Lead",
      "Prospect",
      "VIP",
    ]);
  });
});

describe("sortLabel", () => {
  it("names each of the four orders", () => {
    expect(sortLabel("created", "desc")).toBe("Newest first");
    expect(sortLabel("created", "asc")).toBe("Oldest first");
    expect(sortLabel("name", "asc")).toBe("Name A–Z");
    expect(sortLabel("name", "desc")).toBe("Name Z–A");
  });
});

describe("tagViewLinks", () => {
  it("is active only when the filter is exactly that tag", () => {
    const vip = (tags: string[]) =>
      tagViewLinks({ ...plain, tags }).find((link) => link.label === "VIP");
    expect(vip(["VIP"])?.active).toBe(true);
    expect(vip(["VIP", "Lead"])?.active).toBe(false);
    expect(vip(["VIP"])?.search).toBe("?tag=VIP");
  });

  it("shows the built-in views only until the workspace tags load", () => {
    const labels = (names?: string[]) =>
      tagViewLinks(plain, names).map((link) => link.label);
    expect(labels()).toEqual(["Customer", "Lead", "Prospect", "VIP"]);
    expect(labels(["VIP"])).toEqual(["VIP"]);
    expect(labels([])).toEqual([]);
  });

  it("labels each view by its tag, so a tag named Leads is its own view", () => {
    const links = tagViewLinks(plain, ["Lead", "Leads"]);
    expect(links.map((link) => [link.label, link.search])).toEqual([
      ["Lead", "?tag=Lead"],
      ["Leads", "?tag=Leads"],
    ]);
  });

  it("lists the workspace's tags A–Z by saved name, like the Filter menu", () => {
    const links = tagViewLinks({ ...plain, tags: ["rohit"] }, [
      "Customer",
      "lead",
      "Rohan",
      "Rohit",
      "zebra",
      "alpha",
    ]);
    expect(links.map((link) => link.label)).toEqual([
      "alpha",
      "Customer",
      "lead",
      "Rohan",
      "Rohit",
      "zebra",
    ]);
    expect(links.find((link) => link.label === "Rohit")).toMatchObject({
      search: "?tag=Rohit",
      active: true,
    });
  });
});

describe("toApiParams", () => {
  it("does not send a search under 2 characters", () => {
    expect(toApiParams({ ...plain, q: "j" }).q).toBeUndefined();
    expect(toApiParams({ ...plain, q: "jo" }).q).toBe("jo");
  });

  it("leaves out an empty company and cursor", () => {
    expect(toApiParams(plain)).toEqual({
      tag: [],
      sort: "created",
      dir: "desc",
    });
  });
});

describe("toSearch", () => {
  it("is empty for the default list", () => {
    expect(toSearch(plain)).toBe("");
  });

  it("repeats tag once per tag, the form the API reads", () => {
    expect(toSearch({ ...plain, tags: ["VIP", "Lead"] })).toBe(
      "?tag=VIP&tag=Lead",
    );
  });
});

describe("toSearchParams", () => {
  it("writes nothing for the default list", () => {
    expect(toSearchParams(plain).toString()).toBe("");
  });

  it("writes the direction only when it is not the column's natural one", () => {
    expect(
      toSearchParams({ ...plain, sort: "name", dir: "asc" }).toString(),
    ).toBe("sort=name");
  });

  it("round-trips through parseListQuery", () => {
    const state: ListState = {
      q: "jo",
      tags: ["VIP"],
      company: "Acme",
      sort: "name",
      dir: "desc",
      cursor: "c1",
    };
    expect(parseListQuery(toSearchParams(state))).toEqual(state);
  });
});

describe("withTags", () => {
  it("swaps the tags, keeps the rest, and goes back to page 1", () => {
    expect(
      withTags({ ...plain, q: "jo", tags: ["Lead"], cursor: "c2" }, ["VIP"]),
    ).toBe("?q=jo&tag=VIP");
  });
});
