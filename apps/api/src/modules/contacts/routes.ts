import { Router } from "express";
import type { Pool } from "pg";
import { listContactsQuerySchema } from "@roster/shared";
import { validate } from "../../middleware/validate.js";
import { listContacts } from "./service.js";

export function contactRoutes(pool: Pool): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const query = validate(listContactsQuerySchema, req.query);
    // The session guard has already refused anyone without a user.
    const accountId = req.currentUser!.accountId;
    res.json(await listContacts(pool, accountId, query));
  });

  return router;
}
