import { Router } from "express";
import type { Db } from "../../db/connection.js";
import { z } from "zod";
import {
  ErrorCode,
  addTagSchema,
  listContactsQuerySchema,
  updateContactSchema,
} from "@roster/shared";
import { AppError } from "../../errors.js";
import { parseId, validate } from "../../middleware/validate.js";
import { addTagToContact, removeTagFromContact } from "../tags/service.js";
import {
  getContact,
  listContactActivity,
  listContacts,
  updateContact,
} from "./service.js";

/** `If-Match: "3"` becomes 3. Accepts a weak `W/"3"` too, as browsers may send one. */
function versionFromIfMatch(header: string | undefined): number {
  const match = /^(?:W\/)?"?(\d+)"?$/.exec(header?.trim() ?? "");
  if (!match) {
    throw new AppError(
      ErrorCode.VERSION_REQUIRED,
      "Send the version you edited in an If-Match header.",
    );
  }
  return Number(match[1]);
}

const activityQuerySchema = z.object({
  cursor: z
    .string()
    .regex(/^\d+$/, "This page link is out of date. Start from the first page.")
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
