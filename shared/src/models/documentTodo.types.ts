import { TodoPriority, TodoStatus } from "../constants/statuses";

export interface DocumentTodo {
  id: string;
  /** The yappio-auth account this belongs to. */
  ownerId: string;
  documentId: string;
  title: string;
  description?: string;
  dueDate?: string;
  priority: TodoPriority;
  status: TodoStatus;
  source: "ai" | "manual";
  confidence?: number;
  extractedEvidence?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SuggestedTodo {
  title: string;
  description?: string;
  priority?: TodoPriority;
  dueDate?: string;
}
