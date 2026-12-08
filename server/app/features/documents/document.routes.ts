import { raw, Router } from "express";
import { knownId } from "../../platform/access";
import * as controller from "./document.controller";

const MAX_FILE = "10mb";

export function createDocumentRoutes() {
  const router = Router();
  router.param("id", knownId);

  router.get("/", controller.list);
  router.post("/", controller.withinLimits, raw({ type: "application/pdf", limit: MAX_FILE }), controller.upload);
  router.get("/:id", controller.detail);
  router.get("/:id/file", controller.file);
  router.delete("/:id", controller.remove);

  return router;
}
