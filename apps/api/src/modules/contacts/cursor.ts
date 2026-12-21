import { createHash } from "node:crypto";
import { z } from "zod";
import { ErrorCode } from "@roster/shared";
import { AppError } from "../../errors.js";

/** The last row of a page: its sort value and its id, which breaks ties. */
export interface CursorKey {
  value: string;
  id: string;
}

const payloadSchema = z.object({
  v: z.string(),
  id: z.string().uuid(),
  f: z.string(),
});

function isCanonicalTimestamp(value: string): boolean {
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString() === value;
}

/** A short fingerprint of the filters, sort and direction a cursor was made for. */
export function filterHash(filters: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(filters))
    .digest("base64url")
    .slice(0, 16);
}

export function encodeCursor(key: CursorKey, hash: string): string {
  const payload = { v: key.value, id: key.id, f: hash };
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

function invalid(): AppError {
  return new AppError(
    ErrorCode.VALIDATION_FAILED,
    "Check the highlighted fields.",
    {
      cursor: "This page link is out of date. Start from the first page.",
    },
  );
}

/**
 * Refuses a cursor that is malformed, or that was made for different filters.
 * A cursor from another search would otherwise page silently through the wrong list.
 */
export function decodeCursor(
  cursor: string,
  hash: string,
  sort: "created" | "name",
): CursorKey {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw invalid();
  }

  const result = payloadSchema.safeParse(parsed);
  if (!result.success || result.data.f !== hash) throw invalid();
  // A created cursor goes into a timestamptz comparison. Check it here, so a
  // hand-made cursor is a 400 and not a Postgres error and a 500. Date.parse
  // alone is too kind: it reads 30 February as 2 March, and Postgres does not.
  // A cursor this API made is the ISO string of a real instant, so it must
  // survive a round trip unchanged.
  if (sort === "created" && !isCanonicalTimestamp(result.data.v)) {
    throw invalid();
  }

  return { value: result.data.v, id: result.data.id };
}
