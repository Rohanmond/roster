import { describe, expect, it } from "vitest";
import { RequestError } from "@/api/client";
import { retryTransient } from "./queryClient";

const refused = (status: number) => new RequestError(status, {});

describe("retryTransient", () => {
  it("retries a dropped connection and a server error once", () => {
    expect(retryTransient(0, new Error("Network Error"))).toBe(true);
    expect(retryTransient(0, refused(503))).toBe(true);
    expect(retryTransient(1, refused(503))).toBe(false);
  });

  it("never retries a 4xx, since the answer will not change", () => {
    for (const status of [400, 401, 403, 404, 409, 412]) {
      expect(retryTransient(0, refused(status))).toBe(false);
    }
  });
});
