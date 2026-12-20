import { Router } from "express";
import type { Db } from "../../db/connection.js";
import { listContactsQuerySchema } from "@roster/shared";
import { validate } from "../../middleware/validate.js";
import { listContacts } from "./service.js";

export function contactRoutes(db: Db): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const query = validate(listContactsQuerySchema, req.query);
    // The session guard has already refused anyone without a user.
    const accountId = req.currentUser!.accountId;
    res.json(await listContacts(db, accountId, query));
  });

  return router;
}
