import { Router } from "express";
import { knownId } from "../../platform/access";
import * as controller from "./documentSource.controller";

export function createDocumentSourceRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", controller.list);
  router.get("/:id", controller.detail);
  router.post("/", controller.create);
  router.put("/:id", controller.update);
  router.delete("/:id", controller.remove);
  router.post("/:id/test-paths", controller.testPaths);
  router.post("/:id/enable-monitoring", controller.enableMonitoring);
  router.post("/:id/disable-monitoring", controller.disableMonitoring);

  return router;
}
