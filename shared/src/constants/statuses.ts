export type MetadataValue = string | number | boolean | null;

/** `waiting_ai`: text is extracted, the AI analysis waits for a free slot in the account's daily limit. */
export type DocumentStatus =
  | "pending"
  | "processing"
  | "waiting_ai"
  | "imported"
  | "needs_review"
  | "failed"
  | "archived";
export type TodoStatus = "open" | "in_progress" | "done" | "ignored";
export type TodoPriority = "low" | "medium" | "high";
export type ProcessingJobStatus = "pending" | "running" | "completed" | "failed" | "skipped";
export type OcrStatus = "pending" | "running" | "completed" | "failed" | "empty";
/** `agent`: an agent connected in Yappai Host, through yappio-ai. `mock`: text extraction only. */
export type AiProvider = "agent" | "mock";

export const DocumentStatusLabels: Record<DocumentStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  waiting_ai: "Waiting for AI",
  imported: "Imported",
  needs_review: "Needs Review",
  failed: "Failed",
  archived: "Archived"
};

export const TodoStatusLabels: Record<TodoStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  done: "Done",
  ignored: "Ignored"
};

export const TodoPriorityLabels: Record<TodoPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High"
};

export const ProcessingJobStatusLabels: Record<ProcessingJobStatus, string> = {
  pending: "Pending",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
  skipped: "Skipped"
};

export const OcrStatusLabels: Record<OcrStatus, string> = {
  pending: "Pending",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
  empty: "Empty"
};
