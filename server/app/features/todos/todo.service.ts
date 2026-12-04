import type { DocumentTodo, TodoListResponse, TodoStatus } from "@avvado/shared";
import todoModel from "../../models/documentTodo.model";
import { toApiEntity } from "../../utils/toApiEntity";

export const todoService = {
  async list(ownerId: string): Promise<TodoListResponse> {
    const todos = await todoModel.model.find({ ownerId }).sort({ createdAt: -1 }).lean();
    return { items: todos.map((todo) => toApiEntity(todo) as DocumentTodo), total: todos.length };
  },

  async setStatus(ownerId: string, id: string, status: TodoStatus) {
    const updated = await todoModel.model
      .findOneAndUpdate({ _id: id, ownerId }, { status, updatedAt: new Date().toISOString() }, { new: true })
      .lean();
    return toApiEntity(updated) as DocumentTodo | null;
  }
};
