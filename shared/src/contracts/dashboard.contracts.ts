import type { Document } from "../models/document.types";

/** Counts of the signed-in person's own archive. */
export interface DashboardStatsResponse {
  documents: { total: number; needsReview: number };
  todos: { open: number; dueSoon: number };
  recentDocuments: Document[];
}
