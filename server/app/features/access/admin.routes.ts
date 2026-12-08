import { Router } from "express";
import { accountOf } from "yappio";
import type { Who } from "./account.controller";
import { createAdminController } from "./admin.controller";

/** Accounts, grants and requests, for operators. Mounted behind `requireOperator()`. */
export function createAdminRoutes(who: Who = accountOf) {
  const controller = createAdminController(who);
  const router = Router();

  router.use(controller.operatorsOnly);
  router.get("/accounts", controller.accounts);
  router.put("/accounts/:ownerId/grants/:capability", controller.grant);
  router.delete("/accounts/:ownerId/grants/:capability", controller.revoke);
  router.post("/requests/:id/approve", controller.approve);
  router.post("/requests/:id/decline", controller.decline);

  return router;
}
