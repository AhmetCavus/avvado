import { Router } from "express";
import { accountOf } from "yappio";
import { createAccountController, type Who } from "./account.controller";

/** The signed-in person's own account: who they are, what they may use, and their requests. */
export function createAccountRoutes(who: Who = accountOf) {
  const controller = createAccountController(who);
  const router = Router();

  router.get("/", controller.info);
  router.get("/requests", controller.requests);
  router.post("/requests", controller.request);

  return router;
}
