import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { aiLogIsCovered } from "./check-ai-log.mjs";

const ROW =
  "| 2026-12-22 | Claude | Filters | Only a loader | Added Try again | Raised by the developer |";
const REASON = "AI log: none - only a version bump, nothing was suggested";

const covered = (diff, body = "") => aiLogIsCovered({ diff, body });

test("a new row passes", () => {
  assert.equal(covered(`+${ROW}`), true);
});

test("no row and no reason fails", () => {
  assert.equal(covered("", "## What\n\nA fix."), false);
});

test("editing an old row, or deleting one, is not a new row", () => {
  assert.equal(covered(`-${ROW}\n+${ROW} `), false);
  assert.equal(covered(`-${ROW}`), false);
});

test("a row with an empty cell, or other new text, is not a row", () => {
  assert.equal(covered("+| 2026-12-22 | Claude | Filters | | | |"), false);
  assert.equal(covered("+Some words about AI."), false);
});

test("a reason in the description passes", () => {
  assert.equal(covered("", `## Docs\r\n\r\n${REASON}\r\n`), true);
  assert.equal(covered("", `- ${REASON}`), true);
});

test("a reason has to say something", () => {
  assert.equal(covered("", "AI log: none"), false);
  assert.equal(covered("", "AI log: none - n/a"), false);
  assert.equal(covered("", "AI log: none -\nThe next line is not a reason"), false);
});

test("the untouched template fails, and so does a hidden comment", () => {
  const template = readFileSync(
    new URL("../pull_request_template.md", import.meta.url),
    "utf8",
  );
  assert.match(template, /^AI log:/m);
  assert.equal(covered("", template), false);
  assert.equal(covered("", `<!-- ${REASON} -->`), false);
});
