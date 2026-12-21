import { describe, expect, it } from "vitest";
import { contact } from "@/test/fixtures";
import { changedFields, changedLabels, toFormValues } from "./contactFormValues";

const maya = contact({
  firstName: "Maya",
  lastName: null,
  email: "maya@acme.io",
  phone: null,
  company: "Acme",
});

describe("changedFields", () => {
  it("is empty for the saved values", () => {
    expect(changedFields(maya, toFormValues(maya))).toEqual({});
  });

  it("ignores spaces around a value and treats blank as none", () => {
    const values = {
      ...toFormValues(maya),
      firstName: " Maya ",
      lastName: " ",
    };
    expect(changedFields(maya, values)).toEqual({});
  });

  it("sends only what changed, and null for a cleared field", () => {
    const values = {
      ...toFormValues(maya),
      email: "",
      phone: "415 555 0100",
    };
    expect(changedFields(maya, values)).toEqual({
      email: null,
      phone: "415 555 0100",
    });
  });
});

describe("changedLabels", () => {
  it("names the fields in form order", () => {
    expect(changedLabels({ email: "a@b.co" })).toBe("Email");
    expect(changedLabels({ email: "a@b.co", company: "Acme" })).toBe(
      "Email and Company",
    );
    expect(
      changedLabels({ phone: "1234567", firstName: "M", company: "Acme" }),
    ).toBe("First name, Phone and Company");
  });
});
