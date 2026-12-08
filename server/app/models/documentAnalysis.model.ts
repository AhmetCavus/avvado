import { createCollection, Provider } from "yappio";
import { DocumentAnalysis } from "@avvado/shared";

const DocumentAnalysisModel = createCollection<DocumentAnalysis>("DocumentAnalysis").withSchema({
  ownerId: { ...Provider.String, required: true },
  documentId: { ...Provider.String, required: false },
  processingJobId: { ...Provider.String, required: false },
  sourceId: { ...Provider.String, required: false },
  filePath: { ...Provider.String, required: true },
  fileName: { ...Provider.String, required: true },
  textPreview: { ...Provider.String, required: false },
  fullText: { ...Provider.String, required: false },
  fullTextStored: { ...Provider.Boolean, required: true, default: false },
  pageCount: { ...Provider.Number, required: false },
  engine: { ...Provider.String, required: false },
  summary: { ...Provider.String, required: false },
  detectedLanguage: { ...Provider.String, required: false },
  metadata: { ...Provider.Mixed, required: true, default: {} },
  warnings: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  status: {
    ...Provider.Select,
    required: true,
    enum: ["completed", "failed", "empty", "waiting"] as const,
    default: "completed" as const
  },
  extractedEntities: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  suggestedTitle: { ...Provider.String, required: false },
  suggestedTags: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  suggestedMetadata: { ...Provider.Mixed, required: true, default: {} },
  suggestedTodos: {
    ...Provider.Array.of({
      title: { ...Provider.String, required: true },
      description: { ...Provider.String, required: false },
      priority: { ...Provider.Select, required: false, enum: ["low", "medium", "high"] },
      dueDate: { ...Provider.String, required: false }
    }),
    required: true,
    default: []
  },
  confidence: { ...Provider.Number, required: false },
  rawModelOutput: { ...Provider.Mixed, required: false },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type { DocumentAnalysis };
export type DocumentAnalysisRecord = DocumentAnalysis & { _id?: unknown };
export default DocumentAnalysisModel;
