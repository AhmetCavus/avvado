import { Router } from "express";
import { ownerOf } from "../../platform/access";
import { dashboardService } from "./dashboard.service";

export function createDashboardRoutes() {
  const router = Router();

  router.get("/stats", async (_, response) => {
    response.json(await dashboardService.getStats(ownerOf(response)));
  });

  return router;
}
