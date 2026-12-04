import type { OcrStatus, ProcessingJobStatus } from "../constants/statuses";

export interface ProcessingJob {
  id: string;
  /** The yappio-auth account this belongs to. */
  ownerId: string;
  type: string;
  status: ProcessingJobStatus;
  sourceId?: string;
  filePath?: string;
  fileName?: string;
  documentId?: string;
  analysisId?: string;
  detectedAt?: string;
  startedAt?: string;
  finishedAt?: string;
  ocrStatus?: OcrStatus;
  ocrTextPreview?: string;
  pageCount?: number;
  engine?: string;
  warnings?: string[];
  errorMessage?: string;
  logs: string[];
  createdAt: string;
  updatedAt: string;
}
