import { SuggestedTodo } from "./documentTodo.types";

/** `waiting`: text is extracted and kept until the AI analysis gets a free slot. */
export type DocumentAnalysisStatus = "completed" | "failed" | "empty" | "waiting";

export interface DocumentAnalysis {
  id: string;
  /** The yappio-auth account this belongs to. */
  ownerId: string;
  documentId?: string;
  processingJobId?: string;
  sourceId?: string;
  filePath: string;
  fileName: string;
  textPreview?: string;
  fullText?: string;
  fullTextStored: boolean;
  pageCount?: number;
  engine?: string;
  summary?: string;
  detectedLanguage?: string;
  metadata?: Record<string, unknown>;
  warnings: string[];
  status: DocumentAnalysisStatus;
  extractedEntities: string[];
  suggestedTitle?: string;
  suggestedTags: string[];
  suggestedMetadata: Record<string, unknown>;
  suggestedTodos: SuggestedTodo[];
  confidence?: number;
  rawModelOutput?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
