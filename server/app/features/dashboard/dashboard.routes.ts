import { Router } from "express";
import * as controller from "./dashboard.controller";

export function createDashboardRoutes() {
  const router = Router();
  router.get("/stats", controller.stats);
  return router;
}
