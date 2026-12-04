import type { DashboardStatsResponse } from "@avvado/shared";
import { clientRoutes, requestJson } from "@/integration/yappioClient";

export function fetchDashboardStats() {
  return requestJson<DashboardStatsResponse>(`${clientRoutes.dashboard}/stats`);
}
