import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { parseListQuery } from "../utils/listQuery";
import { useCursorHistory } from "./useCursorHistory";

function at(query: string) {
  return renderHook(() =>
    useCursorHistory(parseListQuery(new URLSearchParams(query))),
  ).result.current;
}

beforeEach(() => sessionStorage.clear());

describe("useCursorHistory", () => {
  it("has no Previous on page 1", () => {
    expect(at("").previous).toEqual({ kind: "none" });
  });

  it("offers the first page on a shared link to a later page", () => {
    expect(at("cursor=c3").previous).toEqual({ kind: "first" });
  });

  it("walks back through the pages this tab visited", () => {
    at("").rememberNext("c2");
    at("cursor=c2").rememberNext("c3");

    expect(at("cursor=c3").previous).toEqual({ kind: "back", cursor: "c2" });
    expect(at("cursor=c2").previous).toEqual({ kind: "back", cursor: null });
  });

  it("keeps a separate trail for each search and filter", () => {
    at("").rememberNext("c2");
    expect(at("tag=VIP&cursor=c2").previous).toEqual({ kind: "first" });
  });
});
