import { Router } from "express";
import { knownId } from "../../platform/access";
import * as controller from "./processing.controller";

export function createProcessingRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", controller.list);
  router.get("/:id", controller.detail);
  router.get("/:id/analysis", controller.analysis);
  router.post("/:id/run-again", controller.runAgain);
  router.delete("/:id", controller.remove);
  router.post("/clear-completed", controller.clearCompleted);

  return router;
}
