import { Router } from "express";
import type { Db } from "../../db/connection.js";
import { bulkAssignSchema, bulkRemoveSchema } from "@roster/shared";
import { validate } from "../../middleware/validate.js";
import { bulkAssignTag, bulkRemoveTag, getTags } from "./service.js";

export function tagRoutes(db: Db): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    res.json(await getTags(db, req.currentUser!.accountId));
  });

  router.post("/bulk-assign", async (req, res) => {
    const input = validate(bulkAssignSchema, req.body ?? {});
    res.json(await bulkAssignTag(db, req.currentUser!, input));
  });

  router.post("/bulk-remove", async (req, res) => {
    const input = validate(bulkRemoveSchema, req.body ?? {});
    res.json(await bulkRemoveTag(db, req.currentUser!, input));
  });

  return router;
}
