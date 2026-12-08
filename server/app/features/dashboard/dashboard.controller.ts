import type { Request, Response } from "express";
import { ownerOf } from "../../platform/access";
import { dashboardService } from "./dashboard.service";

export async function stats(_request: Request, response: Response) {
  response.json(await dashboardService.getStats(ownerOf(response)));
}
