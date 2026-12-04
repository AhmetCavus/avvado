import { createCollection, Provider } from "yappio";
import { DocumentTodo, TodoPriority, TodoStatus } from "@avvado/shared";

const DocumentTodoModel = createCollection<DocumentTodo>("DocumentTodo").withSchema({
  ownerId: { ...Provider.String, required: true },
  documentId: { ...Provider.String, required: true },
  title: { ...Provider.String, required: true },
  description: { ...Provider.String, required: false },
  dueDate: { ...Provider.String, required: false },
  priority: {
    ...Provider.Select,
    required: true,
    enum: ["low", "medium", "high"] as TodoPriority[],
    default: "low" as TodoPriority
  },
  status: {
    ...Provider.Select,
    required: true,
    enum: ["open", "in_progress", "done", "ignored"] as TodoStatus[],
    default: "open" as TodoStatus
  },
  source: {
    ...Provider.Select,
    required: true,
    enum: ["ai", "manual"] as const,
    default: "manual" as const
  },
  confidence: { ...Provider.Number, required: false },
  extractedEvidence: { ...Provider.String, required: false },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type { DocumentTodo };
export type AvvadoTodoRecord = DocumentTodo & { _id?: unknown };
export default DocumentTodoModel;
