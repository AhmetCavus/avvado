import { Router } from "express";
import { knownId } from "../../platform/access";
import * as controller from "./documentAnalysis.controller";

export function createDocumentAnalysisRoutes() {
  const router = Router();
  router.param("id", knownId);
  router.get("/:id", controller.detail);
  return router;
}
