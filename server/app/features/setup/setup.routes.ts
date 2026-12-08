import { Router } from "express";
import * as controller from "./setup.controller";

export function createSetupRoutes() {
  const router = Router();

  router.get("/state", controller.state);
  router.get("/defaults", controller.defaults);
  router.post("/test-paths", controller.testPaths);
  router.post("/complete", controller.complete);

  return router;
}
