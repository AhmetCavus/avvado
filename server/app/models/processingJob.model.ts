import { createCollection, Provider } from "yappio";
import { ProcessingJob } from "@avvado/shared";

const ProcessingJobModel = createCollection<ProcessingJob>("ProcessingJob").withSchema({
  ownerId: { ...Provider.String, required: true },
  type: { ...Provider.String, required: true },
  status: {
    ...Provider.Select,
    required: true,
    enum: ["pending", "running", "completed", "failed", "skipped"] as const,
    default: "pending" as const
  },
  sourceId: { ...Provider.String, required: false },
  filePath: { ...Provider.String, required: false },
  fileName: { ...Provider.String, required: false },
  documentId: { ...Provider.String, required: false },
  analysisId: { ...Provider.String, required: false },
  detectedAt: { ...Provider.String, required: false },
  startedAt: { ...Provider.String, required: false },
  finishedAt: { ...Provider.String, required: false },
  ocrStatus: {
    ...Provider.Select,
    required: false,
    enum: ["pending", "running", "completed", "failed", "empty"] as const
  },
  ocrTextPreview: { ...Provider.String, required: false },
  pageCount: { ...Provider.Number, required: false },
  engine: { ...Provider.String, required: false },
  warnings: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  errorMessage: { ...Provider.String, required: false },
  logs: {
    ...Provider.Array.of({ ...Provider.String, required: false, default: "" }),
    required: true,
    default: []
  },
  createdAt: { ...Provider.String, required: true, default: () => new Date().toISOString() },
  updatedAt: { ...Provider.String, required: true, default: () => new Date().toISOString() }
});

export type { ProcessingJob };
export type ProcessingJobRecord = ProcessingJob & { _id?: unknown };
export default ProcessingJobModel;
