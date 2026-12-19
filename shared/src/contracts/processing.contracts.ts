import { OcrStatus, ProcessingJobStatus } from "../constants/statuses";
import { DocumentAnalysis } from "../models/documentAnalysis.types";
import { ProcessingJob } from "../models/processingJob.types";

/** `documentExists`: whether the job's document is still in the archive (false once it was deleted). */
export type ProcessingJobListItem = ProcessingJob & { documentExists: boolean };

export type ProcessingListResponse = {
  items: ProcessingJobListItem[];
  total: number;
};

export interface ProcessingJobCreateInput {
  ownerId: string;
  documentId?: string;
  type: ProcessingJob["type"];
  status?: ProcessingJobStatus;
  sourceId?: string;
  filePath?: string;
  fileName?: string;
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
  logs?: string[];
}

export interface ProcessingJobListQuery {
  status?: ProcessingJobStatus;
  sourceId?: string;
  limit?: number;
}

export interface ProcessingJobDetailResponse {
  job: ProcessingJob;
  analysis?: DocumentAnalysis | null;
  /** Whether the job's document is still in the archive. */
  documentExists: boolean;
}
