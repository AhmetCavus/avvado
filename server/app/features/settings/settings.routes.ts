import { Router } from "express";
import * as controller from "./settings.controller";

export function createSettingsRoutes() {
  const router = Router();

  router.get("/", controller.get);
  router.put("/", controller.save);
  router.post("/reset", controller.reset);

  return router;
}
