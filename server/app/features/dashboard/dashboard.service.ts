import type { DashboardStatsResponse, Document } from "@avvado/shared";
import documentModel from "../../models/document.model";
import documentTodoModel from "../../models/documentTodo.model";
import { toApiEntity } from "../../utils/toApiEntity";

const WEEK = 7 * 24 * 60 * 60 * 1000;

export const dashboardService = {
  async getStats(ownerId: string): Promise<DashboardStatsResponse> {
    const day = (time: number) => new Date(time).toISOString().slice(0, 10);
    const open = { ownerId, status: { $in: ["open", "in_progress"] } };
    const [total, needsReview, openTodos, dueSoon, recent] = await Promise.all([
      documentModel.model.countDocuments({ ownerId }),
      documentModel.model.countDocuments({ ownerId, status: { $in: ["needs_review", "failed"] } }),
      documentTodoModel.model.countDocuments(open),
      // Due dates are plain days (YYYY-MM-DD). What is overdue counts too.
      documentTodoModel.model.countDocuments({ ...open, dueDate: { $gt: "", $lte: day(Date.now() + WEEK) } }),
      documentModel.model.find({ ownerId }).sort({ createdAt: -1 }).limit(5).lean()
    ]);
    return {
      documents: { total, needsReview },
      todos: { open: openTodos, dueSoon },
      recentDocuments: recent.map((item) => toApiEntity(item) as Document)
    };
  }
};
