import { Router } from "express";
import type { Db } from "../../db/connection.js";
import { z } from "zod";
import {
  ErrorCode,
  addTagSchema,
  companySuggestionsQuerySchema,
  listContactsQuerySchema,
  updateContactSchema,
} from "@roster/shared";
import { AppError } from "../../errors.js";
import { parseId, validate } from "../../middleware/validate.js";
import { addTagToContact, removeTagFromContact } from "../tags/service.js";
import {
  getContact,
  listCompanyNames,
  listContactActivity,
  listContacts,
  updateContact,
} from "./service.js";

/** The largest value a Postgres `integer` column holds. */
const MAX_VERSION = 2_147_483_647;

/**
 * `If-Match: "3"` becomes 3. Only one strong tag, exactly as we send it, is
 * accepted: If-Match uses strong comparison, so a weak `W/"3"` never matches,
 * and a half-written header is refused rather than guessed at.
 */
function versionFromIfMatch(header: string | undefined): number {
  const match = /^"([1-9]\d{0,9})"$/.exec(header?.trim() ?? "");
  const version = match ? Number(match[1]) : NaN;
  if (!(version <= MAX_VERSION)) {
    throw new AppError(
      ErrorCode.VERSION_REQUIRED,
      'Send the version you edited in an If-Match header, like "3".',
    );
  }
  return version;
}

const activityQuerySchema = z.object({
  cursor: z
    .string()
    // Activity ids are bigint: at most 19 digits, and 18 keeps every value in range.
    .regex(
      /^\d{1,18}$/,
      "This page link is out of date. Start from the first page.",
    )
    .optional(),
});

export function contactRoutes(db: Db): Router {
  const router = Router();

  // The session guard has already refused anyone without a user, so
  // `req.currentUser!` is safe in every handler here.

  router.get("/", async (req, res) => {
    const query = validate(listContactsQuerySchema, req.query);
    res.json(await listContacts(db, req.currentUser!.accountId, query));
  });

  // Before "/:id", so "companies" is never read as a contact id.
  router.get("/companies", async (req, res) => {
    const { prefix } = validate(companySuggestionsQuerySchema, req.query);
    res.json(await listCompanyNames(db, req.currentUser!.accountId, prefix));
  });

  router.get("/:id", async (req, res) => {
    const contact = await getContact(
      db,
      req.currentUser!.accountId,
      parseId(req.params.id),
    );
    res.set("ETag", `"${contact.version}"`).json(contact);
  });

  router.patch("/:id", async (req, res) => {
    const id = parseId(req.params.id);
    const version = versionFromIfMatch(req.get("If-Match"));
    const input = validate(updateContactSchema, req.body ?? {});
    const contact = await updateContact(
      db,
      req.currentUser!,
      id,
      version,
      input,
    );
    res.set("ETag", `"${contact.version}"`).json(contact);
  });

  router.get("/:id/activity", async (req, res) => {
    const { cursor } = validate(activityQuerySchema, req.query);
    res.json(
      await listContactActivity(
        db,
        req.currentUser!.accountId,
        parseId(req.params.id),
        cursor,
      ),
    );
  });

  router.post("/:id/tags", async (req, res) => {
    const id = parseId(req.params.id);
    const input = validate(addTagSchema, req.body ?? {});
    res.json(await addTagToContact(db, req.currentUser!, id, input));
  });

  router.delete("/:id/tags/:tagId", async (req, res) => {
    await removeTagFromContact(
      db,
      req.currentUser!,
      parseId(req.params.id),
      parseId(req.params.tagId, "tag"),
    );
    res.status(204).end();
  });

  return router;
}
